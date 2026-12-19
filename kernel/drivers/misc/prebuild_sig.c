// SPDX-License-Identifier: GPL-2.0
/*
 * prebuild_sig - nó de assinatura do kernel Prebuild (redwood)
 *
 * Expõe /sys/kernel/prebuild/{signature,version,device}. Só existe se o
 * kernel foi compilado com CONFIG_PREBUILD_SIG=y (ou seja, por nós), então
 * módulos companheiros podem confirmar que estão no kernel Prebuild e checar
 * uma versão mínima. É apenas informativo/somente-leitura: não altera nada.
 */
#include <linux/kernel.h>
#include <linux/init.h>
#include <linux/kobject.h>
#include <linux/sysfs.h>
#include <linux/printk.h>

#define PREBUILD_SIGNATURE "PREBUILD-REDWOOD"
#define PREBUILD_DEVICE    "redwood"
/* versão da interface de assinatura; suba quando mudar o contrato */
#define PREBUILD_SIG_VER   1

static ssize_t signature_show(struct kobject *kobj,
			      struct kobj_attribute *attr, char *buf)
{
	return sysfs_emit(buf, "%s\n", PREBUILD_SIGNATURE);
}

static ssize_t version_show(struct kobject *kobj,
			    struct kobj_attribute *attr, char *buf)
{
	return sysfs_emit(buf, "%d\n", PREBUILD_SIG_VER);
}

static ssize_t device_show(struct kobject *kobj,
			   struct kobj_attribute *attr, char *buf)
{
	return sysfs_emit(buf, "%s\n", PREBUILD_DEVICE);
}

static struct kobj_attribute signature_attr = __ATTR_RO(signature);
static struct kobj_attribute version_attr   = __ATTR_RO(version);
static struct kobj_attribute device_attr    = __ATTR_RO(device);

static struct attribute *prebuild_attrs[] = {
	&signature_attr.attr,
	&version_attr.attr,
	&device_attr.attr,
	NULL,
};

static const struct attribute_group prebuild_group = {
	.attrs = prebuild_attrs,
};

static struct kobject *prebuild_kobj;

static int __init prebuild_sig_init(void)
{
	int ret;

	prebuild_kobj = kobject_create_and_add("prebuild", kernel_kobj);
	if (!prebuild_kobj)
		return -ENOMEM;

	ret = sysfs_create_group(prebuild_kobj, &prebuild_group);
	if (ret) {
		kobject_put(prebuild_kobj);
		prebuild_kobj = NULL;
		return ret;
	}

	pr_info("prebuild_sig: /sys/kernel/prebuild pronto (%s, iface v%d, %s)\n",
		PREBUILD_SIGNATURE, PREBUILD_SIG_VER, PREBUILD_DEVICE);
	return 0;
}
late_initcall(prebuild_sig_init);
