# Installing FLYER

FLYER is a free Shopify Online Store 2.0 theme by [KIOSK](https://kioskthemes.com).
Installing takes about two minutes.

## 1. Upload the theme

1. In your Shopify admin, go to **Online Store → Themes**.
2. Under **Theme library**, click **Add theme → Upload zip file**.
3. Select `flyer-theme.zip` (the file inside this download, not the outer zip).
4. Wait for the upload to finish. FLYER appears in your theme library as a
   draft. **Your live theme is untouched.**

## 2. Preview before you publish

Click **⋯ → Preview** on the FLYER card. Nothing your customers see changes
until you click Publish, so take your time here.

## 3. Set up your menus

FLYER uses Shopify's two default menus. If your store already has them, there is
nothing to do.

- **Header navigation** → the menu with the handle `main-menu`
- **Footer links** → the menu with the handle `footer`

You can point the header at a different menu in **Customize → Header → Menu**.

## 4. Make it yours

Open **Customize**. Everything below lives in **Theme settings** (the gear icon
at the bottom of the left sidebar):

| Where | What you get |
| --- | --- |
| Colors | Five color schemes. Edit them, or add your own. Each section can then pick which one it uses. |
| Typography | Heading and body fonts, sizes, scale, uppercase headings |
| Layout | Page width, margins, spacing between sections, grid gaps |
| Buttons / Inputs / Variant pills | Corner radius, border thickness and opacity, shadows |
| Product / Collection / Blog cards | Card or standard style, image ratio, text alignment, borders, shadows, color scheme |
| Badges | Sale and sold-out labels, position on the card, corner radius |
| Animations | Reveal sections on scroll, hover effect |
| Cart | Drawer or page, order note, vendor, collection shown in an empty cart |
| Brand information | Headline, description and image, ready to drop into the footer |

### Color schemes, in one sentence

Instead of picking colors section by section, you define a handful of schemes
once (background, text, button, button label, shadow). Each section then
chooses a scheme. Change a scheme and everything using it updates at once.

## 5. Build your pages

Click **Add section** on any template. FLYER ships 32 sections. Layout and
media: slideshow, hero split, image banner, image with text, multicolumn,
collage, multirow, rich text, lookbook. Products and blog: featured collection,
collection list, featured product, related products, featured blog. Content:
collapsible content, FAQ, comparison table, testimonials, trust badges,
countdown, video. Forms: email signup banner, newsletter, contact form. Pages
and tools: page content, quick order list, size guide, wishlist. Store-wide and
advanced: announcement bar, country and language selectors, custom Liquid, and
an app container.

## 6. Sell in the European Union

- **Price reductions.** A struck-through price comes from the product's
  *compare-at price*. When you sell in the EU, an announced reduction follows
  a rule. Enter as compare-at price the lowest price you charged in the 30 days
  before the reduction. The rule comes from the Omnibus Directive 2019/2161
  (article 6a of Directive 98/6/EC).
- **Lowest prior price, shown next to the struck price.** Create a product and
  a variant metafield definition with namespace and key `flyer.prior_price`.
  Use type *Money* and turn on storefront access (Settings → Custom data). Fill
  it on a product or a variant on sale. FLYER then shows "Lowest price in the
  30 days before the reduction" with that amount.
- **Right of withdrawal.** The footer shows a "Withdraw from contract here"
  link. Set the page or form in the footer section (it links your refund
  policy until you do). The same link appears in the customer account page.
- **Accessibility statement and cookies.** The footer can link your
  accessibility statement. It also opens the cookie banner preferences when the
  banner is turned on (Settings → Customer privacy).

## 7. Publish

When you are happy: **⋯ → Publish** on the FLYER card.

---

## Good to know

- **Works without JavaScript.** Add to cart, variant selection, filters, search
  and the cart all work if scripts fail to load.
- **Accessible by default.** Color schemes derive their secondary text and
  border colors so contrast stays above WCAG AA whatever palette you pick.
- **No external dependencies.** No jQuery, no CDN, no tracking.

## Support

Best-effort support, no guaranteed response time:
[kioskthemes.com/support](https://kioskthemes.com/support/)
