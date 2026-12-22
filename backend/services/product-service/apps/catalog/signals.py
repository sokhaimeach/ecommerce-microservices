"""Deterministic catalog cache invalidation signals on catalog model mutations."""

from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from apps.catalog.cache import invalidate_catalog_cache
from apps.catalog.models import Category, Product, ProductImage, ProductVariant


@receiver(post_save, sender=Category)
@receiver(post_delete, sender=Category)
@receiver(post_save, sender=Product)
@receiver(post_delete, sender=Product)
@receiver(post_save, sender=ProductVariant)
@receiver(post_delete, sender=ProductVariant)
@receiver(post_save, sender=ProductImage)
@receiver(post_delete, sender=ProductImage)
def _invalidate_on_catalog_write(sender, **kwargs):
    invalidate_catalog_cache()
