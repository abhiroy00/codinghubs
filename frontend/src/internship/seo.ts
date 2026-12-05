import { LOGO_URL, ORG_ID, organizationNode, type PageMeta } from "../seo/site";
export const INTERNSHIP_META: PageMeta = {
  path: "/internship/",
  title: "Industrial Internship & Training in Delhi | Coding Hubs",
  description:
    "Explore industrial internship and practical training options in Delhi. Enquire about technology programs, eligibility, durations and batches at Coding Hubs, NSP.",
  image: LOGO_URL,
  indexable: true,
  jsonLd: {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      {
        "@type": "WebPage",
        "@id": "https://codinghubs.in/internship/#webpage",
        url: "https://codinghubs.in/internship/",
        name: "Industrial internship and practical training",
        about: { "@id": ORG_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: "https://codinghubs.in/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Internship",
            item: "https://codinghubs.in/internship/",
          },
        ],
      },
    ],
  },
};
