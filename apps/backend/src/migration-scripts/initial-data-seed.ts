import { MedusaContainer } from "@medusajs/framework"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"
import {
  ContainerRegistrationKeys,
  ModuleRegistrationName,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductOptionsWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"

const STORE_NAME = "Arvida"
const CURRENCY = "xof"
const COUNTRY = "ci"
const STANDARD_SHIPPING = 2500
const EXPRESS_SHIPPING = 5000

export default async function initial_data_seed({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT
  )

  const countries = [COUNTRY]

  logger.info("Seeding store data...")
  const {
    result: [defaultSalesChannel],
  } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [
        {
          name: `${STORE_NAME} Online Store`,
          description: `${STORE_NAME} cosmetics and clothing for Côte d'Ivoire`,
        },
      ],
    },
  })

  const {
    result: [publishableApiKey],
  } = await createApiKeysWorkflow(container).run({
    input: {
      api_keys: [
        {
          title: `${STORE_NAME} Publishable API Key`,
          type: "publishable",
          created_by: "",
        },
      ],
    },
  })

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: {
      id: publishableApiKey.id,
      add: [defaultSalesChannel.id],
    },
  })

  await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: STORE_NAME,
          supported_currencies: [
            {
              currency_code: CURRENCY,
              is_default: true,
            },
          ],
          default_sales_channel_id: defaultSalesChannel.id,
        },
      ],
    },
  })

  logger.info("Seeding region data...")
  const { result: regionResult } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "Côte d'Ivoire",
          currency_code: CURRENCY,
          countries,
          payment_providers: ["pp_system_default"],
          metadata: DEFAULT_REGION_STORE_POLICIES,
        },
      ],
    },
  })
  const region = regionResult[0]
  logger.info("Finished seeding regions.")

  logger.info("Seeding tax regions...")
  await createTaxRegionsWorkflow(container).run({
    input: countries.map((country_code) => ({
      country_code,
      provider_id: "tp_system",
    })),
  })
  logger.info("Finished seeding tax regions.")

  logger.info("Seeding stock location data...")
  const { result: stockLocationResult } = await createStockLocationsWorkflow(
    container
  ).run({
    input: {
      locations: [
        {
          name: "Abidjan Warehouse",
          address: {
            city: "Abidjan",
            country_code: "CI",
            address_1: "",
          },
        },
      ],
    },
  })
  const stockLocation = stockLocationResult[0]

  await link.create({
    [Modules.STOCK_LOCATION]: {
      stock_location_id: stockLocation.id,
    },
    [Modules.FULFILLMENT]: {
      fulfillment_provider_id: "manual_manual",
    },
  })

  logger.info("Seeding fulfillment data...")
  const { data: shippingProfileResult } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const shippingProfile = shippingProfileResult[0]

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: "Abidjan Warehouse delivery",
    type: "shipping",
    service_zones: [
      {
        name: "Côte d'Ivoire",
        geo_zones: [
          {
            country_code: COUNTRY,
            type: "country",
          },
        ],
      },
    ],
  })

  await link.create({
    [Modules.STOCK_LOCATION]: {
      stock_location_id: stockLocation.id,
    },
    [Modules.FULFILLMENT]: {
      fulfillment_set_id: fulfillmentSet.id,
    },
  })

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "Standard Shipping",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "Standard",
          description: "Delivery in 2-3 days across Côte d'Ivoire.",
          code: "standard",
        },
        prices: [
          {
            currency_code: CURRENCY,
            amount: STANDARD_SHIPPING,
          },
          {
            region_id: region.id,
            amount: STANDARD_SHIPPING,
          },
        ],
        rules: [
          {
            attribute: "enabled_in_store",
            value: "true",
            operator: "eq",
          },
          {
            attribute: "is_return",
            value: "false",
            operator: "eq",
          },
        ],
      },
      {
        name: "Express Shipping",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "Express",
          description: "Next-day delivery in Abidjan.",
          code: "express",
        },
        prices: [
          {
            currency_code: CURRENCY,
            amount: EXPRESS_SHIPPING,
          },
          {
            region_id: region.id,
            amount: EXPRESS_SHIPPING,
          },
        ],
        rules: [
          {
            attribute: "enabled_in_store",
            value: "true",
            operator: "eq",
          },
          {
            attribute: "is_return",
            value: "false",
            operator: "eq",
          },
        ],
      },
    ],
  })
  logger.info("Finished seeding fulfillment data.")

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: {
      id: stockLocation.id,
      add: [defaultSalesChannel.id],
    },
  })
  logger.info("Finished seeding stock location data.")

  logger.info("Seeding product data...")

  const { result: categoryResult } = await createProductCategoriesWorkflow(
    container
  ).run({
    input: {
      product_categories: [
        {
          name: "Cosmetics",
          handle: "cosmetics",
          is_active: true,
        },
        {
          name: "Men",
          handle: "men",
          is_active: true,
        },
        {
          name: "Women",
          handle: "women",
          is_active: true,
        },
        {
          name: "Kids",
          handle: "kids",
          is_active: true,
        },
      ],
    },
  })

  const { result: collectionResult } = await createCollectionsWorkflow(
    container
  ).run({
    input: {
      collections: [
        { title: "Cosmetics", handle: "cosmetics" },
        { title: "Men", handle: "men" },
        { title: "Women", handle: "women" },
        { title: "Kids", handle: "kids" },
      ],
    },
  })

  const categoryId = (name: string) =>
    categoryResult.find((cat) => cat.name === name)!.id
  const collectionId = (title: string) =>
    collectionResult.find((collection) => collection.title === title)!.id

  const { result: productOptionsResult } = await createProductOptionsWorkflow(
    container
  ).run({
    input: {
      product_options: [
        {
          title: "Size",
          values: ["S", "M", "L", "XL"],
        },
        {
          title: "Kids Size",
          values: ["4", "6", "8", "10"],
        },
        {
          title: "Volume",
          values: ["50 ml", "100 ml"],
        },
      ],
    },
  })
  const optionId = (title: string) =>
    productOptionsResult.find((option) => option.title === title)!.id

  const xofPrice = (amount: number) => [
    {
      amount,
      currency_code: CURRENCY,
    },
  ]

  const clothingVariants = (
    skuPrefix: string,
    sizes: string[],
    colors: string[],
    amount: number,
    sizeOption: string
  ) =>
    sizes.flatMap((size) =>
      colors.map((color) => ({
        title: `${size} / ${color}`,
        sku: `${skuPrefix}-${size}-${color}`.toUpperCase().replace(/\s+/g, "-"),
        options: {
          [sizeOption]: size,
          Color: color,
        },
        prices: xofPrice(amount),
      }))
    )

  const volumeVariants = (skuPrefix: string, amount50: number, amount100: number) => [
    {
      title: "50 ml",
      sku: `${skuPrefix}-50ML`,
      options: { Volume: "50 ml" },
      prices: xofPrice(amount50),
    },
    {
      title: "100 ml",
      sku: `${skuPrefix}-100ML`,
      options: { Volume: "100 ml" },
      prices: xofPrice(amount100),
    },
  ]

  await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: "Arvida Shea Body Butter",
          category_ids: [categoryId("Cosmetics")],
          collection_id: collectionId("Cosmetics"),
          description:
            "Rich shea body butter made for daily moisture in Côte d'Ivoire's climate. Softens skin without a heavy residue.",
          handle: "shea-body-butter",
          weight: 180,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/shea-body-butter.svg" }],
          thumbnail: "/images/arvida/shea-body-butter.svg",
          options: [{ id: optionId("Volume") }],
          variants: volumeVariants("ARV-SHEA", 8500, 14500),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Arvida Glow Face Cream",
          category_ids: [categoryId("Cosmetics")],
          collection_id: collectionId("Cosmetics"),
          description:
            "Lightweight face cream with a soft finish for morning and evening routines.",
          handle: "glow-face-cream",
          weight: 120,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/glow-face-cream.svg" }],
          thumbnail: "/images/arvida/glow-face-cream.svg",
          options: [{ id: optionId("Volume") }],
          variants: volumeVariants("ARV-GLOW", 12000, 19500),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Arvida Men's Cotton Shirt",
          category_ids: [categoryId("Men")],
          collection_id: collectionId("Men"),
          description:
            "Breathable cotton shirt cut for everyday wear. Easy to dress up or keep casual.",
          handle: "mens-cotton-shirt",
          weight: 280,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/mens-cotton-shirt.svg" }],
          thumbnail: "/images/arvida/mens-cotton-shirt.svg",
          options: [
            { id: optionId("Size") },
            { title: "Color", values: ["Black", "White"] },
          ],
          variants: clothingVariants(
            "ARV-MSHIRT",
            ["S", "M", "L", "XL"],
            ["Black", "White"],
            15000,
            "Size"
          ),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Arvida Men's Chino Shorts",
          category_ids: [categoryId("Men")],
          collection_id: collectionId("Men"),
          description:
            "Tailored chino shorts for warm days, with a clean fit and durable cotton twill.",
          handle: "mens-chino-shorts",
          weight: 320,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/mens-chino-shorts.svg" }],
          thumbnail: "/images/arvida/mens-chino-shorts.svg",
          options: [
            { id: optionId("Size") },
            { title: "Color", values: ["Navy", "Sand"] },
          ],
          variants: clothingVariants(
            "ARV-MSHORTS",
            ["S", "M", "L", "XL"],
            ["Navy", "Sand"],
            18000,
            "Size"
          ),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Arvida Women's Linen Dress",
          category_ids: [categoryId("Women")],
          collection_id: collectionId("Women"),
          description:
            "Airy linen dress with a relaxed silhouette, made for daytime in the heat.",
          handle: "womens-linen-dress",
          weight: 350,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/womens-linen-dress.svg" }],
          thumbnail: "/images/arvida/womens-linen-dress.svg",
          options: [
            { id: optionId("Size") },
            { title: "Color", values: ["White", "Sand"] },
          ],
          variants: clothingVariants(
            "ARV-WDRESS",
            ["S", "M", "L", "XL"],
            ["White", "Sand"],
            28000,
            "Size"
          ),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Arvida Women's Wrap Top",
          category_ids: [categoryId("Women")],
          collection_id: collectionId("Women"),
          description:
            "Soft wrap top that pairs with trousers or a skirt. Light enough for everyday wear.",
          handle: "womens-wrap-top",
          weight: 220,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/womens-wrap-top.svg" }],
          thumbnail: "/images/arvida/womens-wrap-top.svg",
          options: [
            { id: optionId("Size") },
            { title: "Color", values: ["Black", "White"] },
          ],
          variants: clothingVariants(
            "ARV-WTOP",
            ["S", "M", "L", "XL"],
            ["Black", "White"],
            16000,
            "Size"
          ),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Arvida Kids Cotton Tee",
          category_ids: [categoryId("Kids")],
          collection_id: collectionId("Kids"),
          description:
            "Soft cotton tee for kids, easy to wash and comfortable for school or play.",
          handle: "kids-cotton-tee",
          weight: 160,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/kids-cotton-tee.svg" }],
          thumbnail: "/images/arvida/kids-cotton-tee.svg",
          options: [
            { id: optionId("Kids Size") },
            { title: "Color", values: ["Black", "White"] },
          ],
          variants: clothingVariants(
            "ARV-KTEE",
            ["4", "6", "8", "10"],
            ["Black", "White"],
            8000,
            "Kids Size"
          ),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
        {
          title: "Arvida Kids Play Shorts",
          category_ids: [categoryId("Kids")],
          collection_id: collectionId("Kids"),
          description:
            "Durable shorts for kids, cut for movement and all-day comfort.",
          handle: "kids-play-shorts",
          weight: 180,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          images: [{ url: "/images/arvida/kids-play-shorts.svg" }],
          thumbnail: "/images/arvida/kids-play-shorts.svg",
          options: [
            { id: optionId("Kids Size") },
            { title: "Color", values: ["Navy", "Sand"] },
          ],
          variants: clothingVariants(
            "ARV-KSHORTS",
            ["4", "6", "8", "10"],
            ["Navy", "Sand"],
            9000,
            "Kids Size"
          ),
          sales_channels: [{ id: defaultSalesChannel.id }],
        },
      ],
    },
  })
  logger.info("Finished seeding product data.")

  logger.info("Seeding inventory levels.")

  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id"],
  })

  await createInventoryLevelsWorkflow(container).run({
    input: {
      inventory_levels: inventoryItems.map((item) => ({
        location_id: stockLocation.id,
        stocked_quantity: 1000000,
        inventory_item_id: item.id,
      })),
    },
  })

  logger.info("Finished seeding inventory levels data.")
}
