from decimal import Decimal

from django.db.models import Count, Q
from rest_framework import generics, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.cache import (
    cache_get_safe,
    cache_set_safe,
    make_categories_cache_key,
    make_product_detail_cache_key,
    make_products_list_cache_key,
)
from apps.catalog.models import Category, Product, ProductVariant
from apps.catalog.serializers import (
    AdminCategorySerializer,
    AdminProductSerializer,
    CategorySerializer,
    ProductDetailSerializer,
    ProductListSerializer,
    VariantQuoteRequestSerializer,
)
from py_common.permissions import IsInternalService, IsStaffOrAdmin


class CategoryListView(generics.ListAPIView):
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        return (
            Category.objects.filter(is_active=True)
            .annotate(active_product_count=Count("products", filter=Q(products__is_active=True), distinct=True))
            .order_by("sort_order", "name")
        )

    def list(self, request, *args, **kwargs):
        cache_key = make_categories_cache_key()
        cached = cache_get_safe(cache_key)
        if cached is not None:
            return Response(cached, status=status.HTTP_200_OK)

        serializer = self.get_serializer(self.get_queryset(), many=True)
        data = serializer.data
        cache_set_safe(cache_key, data)
        return Response(data, status=status.HTTP_200_OK)


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    lookup_field = "slug"

    def get_queryset(self):
        qs = Product.objects.filter(is_active=True).select_related("category").prefetch_related("variants", "images")

        dept = self.request.query_params.get("department")
        if dept and dept != "all":
            qs = qs.filter(department=dept)

        audience = self.request.query_params.get("audience")
        if audience and audience != "all":
            qs = qs.filter(audience=audience)

        category_slug = self.request.query_params.get("category")
        if category_slug and category_slug != "all":
            qs = qs.filter(Q(category__slug=category_slug) | Q(category__parent__slug=category_slug))

        subcat = self.request.query_params.get("subcategory")
        if subcat and subcat != "all":
            qs = qs.filter(subcategory=subcat)

        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(title__icontains=search) | Q(description__icontains=search) | Q(fabric__icontains=search)
            )

        sort = self.request.query_params.get("sort")
        if sort == "price_asc":
            qs = qs.order_by("base_price")
        elif sort == "price_desc":
            qs = qs.order_by("-base_price")
        elif sort == "newest":
            qs = qs.order_by("-created_at")

        return qs

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductListSerializer

    def get_object(self):
        lookup_value = self.kwargs[self.lookup_field]
        queryset = self.get_queryset()
        if lookup_value.isdigit():
            obj = queryset.filter(id=int(lookup_value)).first()
            if obj:
                return obj
        return queryset.filter(slug=lookup_value).first() or super().get_object()

    def list(self, request, *args, **kwargs):
        cache_key = make_products_list_cache_key(request.query_params)
        cached = cache_get_safe(cache_key)
        if cached is not None:
            return Response(cached, status=status.HTTP_200_OK)

        response = super().list(request, *args, **kwargs)
        if response.status_code == status.HTTP_200_OK:
            cache_set_safe(cache_key, response.data)
        return response

    def retrieve(self, request, *args, **kwargs):
        lookup_value = str(kwargs.get(self.lookup_field, ""))
        cache_key = make_product_detail_cache_key(lookup_value)
        cached = cache_get_safe(cache_key)
        if cached is not None:
            return Response(cached, status=status.HTTP_200_OK)

        response = super().retrieve(request, *args, **kwargs)
        if response.status_code == status.HTTP_200_OK:
            cache_set_safe(cache_key, response.data)
        return response


class AdminCategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = AdminCategorySerializer
    lookup_field = "id"

    def get_queryset(self):
        qs = (
            Category.objects.select_related("parent")
            .annotate(
                product_count_agg=Count("products", distinct=True),
                children_count_agg=Count("children", distinct=True),
            )
            .order_by("sort_order", "name")
        )

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(slug__icontains=search) | Q(description__icontains=search))

        department = self.request.query_params.get("department")
        if department and department != "all":
            qs = qs.filter(department=department)

        audience = self.request.query_params.get("audience")
        if audience and audience != "all":
            qs = qs.filter(audience=audience)

        is_active = self.request.query_params.get("is_active")
        if is_active is not None and is_active != "":
            qs = qs.filter(is_active=(is_active.lower() in ("true", "1")))

        return qs

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        product_count = instance.products.count()
        if product_count > 0:
            return Response(
                {
                    "error": {
                        "code": "CATEGORY_IN_USE",
                        "message": (
                            f"Cannot delete category '{instance.name}' because it has "
                            f"{product_count} associated product(s). Reassign or remove them first."
                        ),
                        "details": {"product_count": product_count},
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )

        children_count = instance.children.count()
        if children_count > 0:
            return Response(
                {
                    "error": {
                        "code": "CATEGORY_HAS_CHILDREN",
                        "message": (
                            f"Cannot delete category '{instance.name}' because it has "
                            f"{children_count} child category/categories. Remove or reassign them first."
                        ),
                        "details": {"children_count": children_count},
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )

        return super().destroy(request, *args, **kwargs)


class AdminProductViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = AdminProductSerializer
    lookup_field = "id"

    def get_queryset(self):
        qs = (
            Product.objects.all()
            .select_related("category")
            .prefetch_related("variants", "images")
            .order_by("-created_at")
        )

        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(title__icontains=search) | Q(description__icontains=search) | Q(slug__icontains=search)
            )

        category = self.request.query_params.get("category")
        if category and category != "all":
            qs = qs.filter(category__slug=category)

        department = self.request.query_params.get("department")
        if department and department != "all":
            qs = qs.filter(department=department)

        is_active = self.request.query_params.get("is_active")
        if is_active is not None and is_active != "":
            qs = qs.filter(is_active=(is_active.lower() in ("true", "1")))

        return qs


class InternalVariantQuoteView(APIView):
    """Internal batch SKU pricing endpoint returning authoritative catalog prices and metadata."""

    permission_classes = [IsInternalService]

    def post(self, request):
        serializer = VariantQuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        quantities_by_id = {}
        ordered_ids = []

        for item in serializer.validated_data.get("items") or []:
            vid = item["variant_id"]
            if vid not in quantities_by_id:
                ordered_ids.append(vid)
                quantities_by_id[vid] = 0
            quantities_by_id[vid] += item["quantity"]

        for vid in serializer.validated_data.get("variant_ids") or []:
            if vid not in quantities_by_id:
                ordered_ids.append(vid)
                quantities_by_id[vid] = 1

        variants = (
            ProductVariant.objects.filter(id__in=ordered_ids)
            .select_related("product", "product__category")
            .prefetch_related("product__images")
        )
        variants_by_id = {v.id: v for v in variants}

        quotes = []
        missing_variant_ids = []
        for vid in ordered_ids:
            variant = variants_by_id.get(vid)
            if not variant:
                missing_variant_ids.append(vid)
                continue

            unit_price = variant.effective_price.quantize(Decimal("0.01"))
            qty = quantities_by_id[vid]
            line_total = (unit_price * qty).quantize(Decimal("0.01"))
            is_available = bool(variant.is_active and variant.product.is_active and variant.stock >= qty)

            quotes.append(
                {
                    "variant_id": variant.id,
                    "product_id": variant.product_id,
                    "product_slug": variant.product.slug,
                    "product_title": variant.product.title,
                    "sku": variant.sku,
                    "size": variant.size,
                    "color": variant.color,
                    "color_hex": variant.color_hex,
                    "unit_price": str(unit_price),
                    "requested_quantity": qty,
                    "line_total": str(line_total),
                    "available_stock": variant.stock,
                    "is_active": variant.is_active,
                    "product_is_active": variant.product.is_active,
                    "is_available": is_available,
                    "thumbnail": variant.product.primary_image,
                }
            )

        return Response(
            {
                "quotes": quotes,
                "missing_variant_ids": missing_variant_ids,
            },
            status=status.HTTP_200_OK,
        )
