import { Button, Heading } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { STORE_NAME } from "@lib/util/store-name"

const Hero = () => {
  return (
    <div className="h-[75vh] w-full border-b border-ui-border-base relative bg-ui-bg-subtle">
      <div className="absolute inset-0 z-10 flex flex-col justify-center items-center text-center small:p-32 gap-6">
        <span>
          <Heading
            level="h1"
            className="text-3xl leading-10 text-ui-fg-base font-normal"
          >
            {STORE_NAME}
          </Heading>
          <Heading
            level="h2"
            className="text-3xl leading-10 text-ui-fg-subtle font-normal"
          >
            Cosmetics and clothing for men, women, and kids
          </Heading>
        </span>
        <p className="text-ui-fg-subtle max-w-xl">
          Shop {STORE_NAME} in Côte d&apos;Ivoire. Prices in XOF (FCFA).
        </p>
        <LocalizedClientLink href="/store">
          <Button variant="secondary">Shop the catalog</Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default Hero
