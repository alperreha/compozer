import { themes as prismThemes } from "prism-react-renderer";

const repository = process.env.GITHUB_REPOSITORY || "alperreha/compozer";
const [repositoryOwner = "alperreha", repositoryName = "compozer"] = repository.split("/");
const userOrOrganizationPage = repositoryName.endsWith(".github.io");

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: "Compozer",
  tagline: "Component-aware visual feedback for React and Vite",
  url: `https://${repositoryOwner}.github.io`,
  baseUrl: userOrOrganizationPage ? "/" : `/${repositoryName}/`,
  organizationName: repositoryOwner,
  projectName: repositoryName,
  deploymentBranch: "gh-pages",
  trailingSlash: false,
  onBrokenLinks: "throw",
  onBrokenAnchors: "throw",

  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "/",
          sidebarPath: "./sidebars.mjs",
        },
        blog: false,
        pages: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      },
    ],
  ],

  themeConfig: {
    metadata: [
      {
        name: "description",
        content: "Install Compozer and collect source-aware visual feedback in React and Vite.",
      },
    ],
    announcementBar: {
      id: "early_preview",
      content: "Compozer is in early preview — APIs may evolve before 1.0.",
      backgroundColor: "#7c3aed",
      textColor: "#ffffff",
      isCloseable: true,
    },
    navbar: {
      title: "COMPOZER",
      items: [
        { type: "doc", docId: "installation", label: "Installation", position: "left" },
        { type: "doc", docId: "usage", label: "Usage", position: "left" },
        {
          href: `https://github.com/${repositoryOwner}/${repositoryName}`,
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      copyright: `Compozer · ${new Date().getFullYear()}`,
    },
    colorMode: {
      defaultMode: "dark",
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ["bash", "json"],
    },
  },
};

export default config;
