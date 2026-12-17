// SPDX-License-Identifier: GPL-2.0
/*
 * nf_ttl_fix - força um TTL / hop-limit fixo em todos os pacotes de saída.
 *
 * Roda em NF_INET_POST_ROUTING com prioridade LAST, depois de NAT/mangle, de
 * modo que tanto o tráfego do próprio aparelho quanto o encaminhado (tethering)
 * saem com o mesmo TTL. Isso mascara o compartilhamento de conexão e sobrevive
 * a flushes de iptables feitos pelo netd do Android, por não ser uma regra.
 *
 * Controle em tempo de execução:
 *   /sys/module/nf_ttl_fix/parameters/ttl_value   (0 = desliga, padrão 65)
 */
#include <linux/module.h>
#include <linux/netfilter.h>
#include <linux/netfilter_ipv4.h>
#include <linux/netfilter_ipv6.h>
#include <linux/ip.h>
#include <linux/ipv6.h>
#include <linux/skbuff.h>
#include <net/checksum.h>

static unsigned int ttl_value = 65;
module_param(ttl_value, uint, 0644);
MODULE_PARM_DESC(ttl_value, "TTL/hop-limit fixo nos pacotes de saída (0 = desligado)");

static unsigned int ttl_fix_ipv4(void *priv, struct sk_buff *skb,
				 const struct nf_hook_state *state)
{
	struct iphdr *iph;
	u8 old, val = (u8)ttl_value;

	if (!val || !skb)
		return NF_ACCEPT;

	iph = ip_hdr(skb);
	/* Só mexe em dados (TCP/UDP). Preserva ICMP, IGMP e demais
	 * protocolos de controle, que podem depender do TTL original. */
	if (iph->protocol != IPPROTO_TCP && iph->protocol != IPPROTO_UDP)
		return NF_ACCEPT;
	if (iph->ttl == val)
		return NF_ACCEPT;
	if (skb_ensure_writable(skb, sizeof(struct iphdr)))
		return NF_ACCEPT;

	iph = ip_hdr(skb);
	old = iph->ttl;
	csum_replace2(&iph->check, htons(old << 8), htons(val << 8));
	iph->ttl = val;
	return NF_ACCEPT;
}

#if IS_ENABLED(CONFIG_IPV6)
static unsigned int ttl_fix_ipv6(void *priv, struct sk_buff *skb,
				 const struct nf_hook_state *state)
{
	struct ipv6hdr *ip6h;
	u8 val = (u8)ttl_value;

	if (!val || !skb)
		return NF_ACCEPT;

	ip6h = ipv6_hdr(skb);
	/* Só mexe em dados (TCP/UDP). Nunca tocar em ICMPv6/NDP: as
	 * mensagens de descoberta de vizinhos (RS/RA/NS/NA) exigem
	 * hop_limit 255 (RFC 4861) e são descartadas se for alterado,
	 * o que quebra a configuração de IPv6 na rede móvel. */
	if (ip6h->nexthdr != IPPROTO_TCP && ip6h->nexthdr != IPPROTO_UDP)
		return NF_ACCEPT;
	if (ip6h->hop_limit == val)
		return NF_ACCEPT;
	if (skb_ensure_writable(skb, sizeof(struct ipv6hdr)))
		return NF_ACCEPT;

	ip6h = ipv6_hdr(skb);
	ip6h->hop_limit = val;	/* IPv6 não tem checksum no cabeçalho */
	return NF_ACCEPT;
}
#endif

static const struct nf_hook_ops ttl_fix_ops[] = {
	{
		.hook     = ttl_fix_ipv4,
		.pf       = NFPROTO_IPV4,
		.hooknum  = NF_INET_POST_ROUTING,
		.priority = NF_IP_PRI_LAST,
	},
#if IS_ENABLED(CONFIG_IPV6)
	{
		.hook     = ttl_fix_ipv6,
		.pf       = NFPROTO_IPV6,
		.hooknum  = NF_INET_POST_ROUTING,
		.priority = NF_IP6_PRI_LAST,
	},
#endif
};

static int __init nf_ttl_fix_init(void)
{
	return nf_register_net_hooks(&init_net, ttl_fix_ops,
				     ARRAY_SIZE(ttl_fix_ops));
}

static void __exit nf_ttl_fix_exit(void)
{
	nf_unregister_net_hooks(&init_net, ttl_fix_ops,
				ARRAY_SIZE(ttl_fix_ops));
}

module_init(nf_ttl_fix_init);
module_exit(nf_ttl_fix_exit);

MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("TTL/hop-limit fixo nos pacotes de saída (anti-detecção de tethering)");
