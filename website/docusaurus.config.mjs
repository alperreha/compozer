import { readFileSync } from "node:fs";
import { themes as prismThemes } from "prism-react-renderer";

const repository = process.env.GITHUB_REPOSITORY || "alperreha/compozer";
const [repositoryOwner = "alperreha", repositoryName = "compozer"] = repository.split("/");
const userOrOrganizationPage = repositoryName.endsWith(".github.io");

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: "Rehash Compozer",
  customFields: {
    agentInstructions: readFileSync(new URL("../packages/compozer/INSTRUCTIONS.md", import.meta.url), "utf8"),
  },
  tagline: "Source-aware visual feedback for React, Solid, and Vite",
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
        content: "Install Rehash Compozer and collect source-aware visual feedback in React, Solid, and Vite.",
      },
    ],
    announcementBar: {
      id: "early_preview",
      content: "Rehash Compozer is in early preview — APIs may evolve before 1.0.",
      backgroundColor: "#2563eb",
      textColor: "#ffffff",
      isCloseable: true,
    },
    navbar: {
      title: "REHASH COMPOZER",
      items: [
        { type: "doc", docId: "installation", label: "Installation", position: "left" },
        { type: "doc", docId: "usage", label: "Usage", position: "left" },
        { type: "doc", docId: "adapters", label: "Adapters & Node.js", position: "left" },
        { type: "doc", docId: "agent-setup", label: "Agent instructions", position: "left" },
        {
          href: `https://github.com/${repositoryOwner}/${repositoryName}`,
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      copyright: `Rehash Compozer · ${new Date().getFullYear()}`,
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
