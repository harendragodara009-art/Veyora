import type { HomepageConfig } from './storefront.schema';

export const homepageConfig: HomepageConfig = {
  sections: [
    {
      id: 'editorial-hero',
      label: 'Editorial Foundation Hero',
      order: 1,
      visible: true,
    },
    {
      id: 'category-pillars',
      label: 'Multi-Category Expansion Pillars',
      order: 2,
      visible: true,
    },
    {
      id: 'design-system',
      label: 'Visual Design System Specimen',
      order: 3,
      visible: true,
    },
    {
      id: 'architecture-blueprint',
      label: 'Route & Editability Architecture',
      order: 4,
      visible: true,
    },
  ],
  hero: {
    kicker: 'Phase 01 · Architectural Foundation · India',
    headline: 'Curated for Everyday Living.',
    description:
      'VEYORA is being architected as a disciplined Indian multi-category retail house—beginning with contemporary fashion and expanding deliberately across home, kitchen, beauty, lifestyle, and electronics.',
    primaryCtaLabel: 'Explore Categories',
    primaryCtaTo: '/category/fashion',
    secondaryCtaLabel: 'Admin Foundation',
    secondaryCtaTo: '/admin/settings',
    imagePath: '/src/assets/images/veyora_editorial_hero_1796925201111.jpg',
    imageAlt:
      'Sunlit warm ivory Indian limestone gallery featuring a tailored deep navy overcoat on an oak bench beside a ceramic vessel on honed travertine',
  },
  pillarsHeading: 'Planned Multi-Category Architecture',
  pillarsSubheading:
    'Every category is structured centrally for future CMS publishing, supplier onboarding, and clean catalogue scaling without layout debt.',
  pillars: [
    {
      slug: 'fashion',
      name: 'Fashion & Tailoring',
      launchStage: 'Initial Launch Pillar',
      summary:
        'Contemporary Indian silhouettes, natural handloom cottons, structured outerwear, and everyday wardrobe essentials built around tactile fabrics.',
      subcategories: ['Menswear', 'Womenswear', 'Handloom Linen', 'Footwear & Leather'],
      imagePath: '/src/assets/images/veyora_pillar_fashion_1796925201888.jpg',
      imageAlt:
        'Folded deep navy, warm ivory, and forest green handloom linen and khadi silk garments arranged on honed travertine',
    },
    {
      slug: 'home-kitchen',
      name: 'Home & Kitchen',
      launchStage: 'Expansion Wave 01',
      summary:
        'Quiet architectural objects for Indian homes—stoneware ceramics, brushed brass serveware, woven table linens, and durable kitchen tools.',
      subcategories: ['Tableware & Ceramics', 'Textiles & Bedding', 'Lighting', 'Kitchen Craft'],
      imagePath: '/src/assets/images/veyora_pillar_home_1796925203324.jpg',
      imageAlt:
        'Matte ivory stoneware ceramic vessels and brushed champagne brass sculptural tray on a pale limestone table',
    },
    {
      slug: 'beauty-lifestyle-electronics',
      name: 'Beauty, Lifestyle & Electronics',
      launchStage: 'Expansion Wave 02',
      summary:
        'Botanical personal care, refined stationery, travel companions, and minimalist personal electronics unified under a single editorial standard.',
      subcategories: ['Apothecary & Skincare', 'Desk & Paper', 'Travel Goods', 'Minimalist Audio'],
      imagePath: '/src/assets/images/veyora_pillar_lifestyle_1796925203753.jpg',
      imageAlt:
        'Amber glass apothecary bottle, forest green linen-bound journal, and brushed brass desk vessel on a warm travertine block',
    },
  ],
};
