import { LOGO_URL, ORG_ID, organizationNode, type PageMeta } from "../seo/site";
export const INTERNSHIP_META: PageMeta = {
  path: "/internship/",
  title: "Technology Internship in Delhi & Remote | Coding Hubs",
  description:
    "Explore mentor-guided internships in AI, full stack, data, cloud and frontend. Learn about practical projects, eligibility and remote or Delhi training at Coding Hubs.",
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
        name: "Technology internship and practical training",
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
