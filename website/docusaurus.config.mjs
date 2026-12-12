import { readFileSync } from "node:fs";
import { themes as prismThemes } from "prism-react-renderer";

const repository = process.env.GITHUB_REPOSITORY || "alperreha/compozer";
const [repositoryOwner = "alperreha", repositoryName = "compozer"] = repository.split("/");
const userOrOrganizationPage = repositoryName.endsWith(".github.io");

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: "Rehash Compozer",
  favicon: "img/mark.svg",
  customFields: {
    agentInstructions: readFileSync(new URL("../packages/compozer/INSTRUCTIONS.md", import.meta.url), "utf8"),
  },
  tagline: "Source-aware visual feedback for React, Solid, and Vite",
  url: `https://${repositoryOwner}.github.io`,
  baseUrl: userOrOrganizationPage ? "/" : `/${repositoryName}/`,
  organizationName: repositoryOwner,
  projectName: repositoryName,
  deploymentBranch: "gh-pages",
  onBrokenLinks: "throw",
  onBrokenAnchors: "throw",

  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  plugins: [
    [
      "@docusaurus/plugin-client-redirects",
      {
        redirects: ["usage", "adapters", "agent-setup"].map((slug) => ({
          from: `/${slug}`,
          to: `/docs/${slug}/`,
        })),
      },
    ],
  ],

  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "docs",
          sidebarPath: "./sidebars.mjs",
        },
        blog: false,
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
    navbar: {
      title: "Compozer",
      logo: { alt: "", src: "img/mark.svg", width: 32, height: 32 },
      items: [
        { to: "/", label: "Overview", position: "left", exact: true },
        { to: "/docs/", activeBaseRegex: "/docs(/usage)?/?$", label: "Docs", position: "left" },
        { to: "/docs/adapters/", label: "Adapters", position: "left" },
        { to: "/docs/agent-setup/", label: "For agents", position: "left" },
        {
          href: `https://github.com/${repositoryOwner}/${repositoryName}`,
          label: "GitHub",
          position: "right",
          className: "repo-link",
        },
      ],
    },
    footer: {
      links: [
        {
          title: "Documentation",
          items: [
            { label: "Installation", to: "/docs" },
            { label: "Usage", to: "/docs/usage" },
            { label: "Adapters and Node.js", to: "/docs/adapters" },
          ],
        },
        {
          title: "Resources",
          items: [
            { label: "Agent instructions", to: "/docs/agent-setup" },
            { label: "Examples", href: `https://github.com/${repositoryOwner}/${repositoryName}/tree/main/examples` },
            { label: "Compiler protocol", href: `https://github.com/${repositoryOwner}/${repositoryName}/blob/main/packages/compozer/PROTOCOL.md` },
          ],
        },
        {
          title: "Project",
          items: [
            { label: "GitHub", href: `https://github.com/${repositoryOwner}/${repositoryName}` },
            { label: "Report an issue", href: `https://github.com/${repositoryOwner}/${repositoryName}/issues` },
            { label: "MIT license", href: `https://github.com/${repositoryOwner}/${repositoryName}/blob/main/LICENSE` },
          ],
        },
      ],
      logo: { alt: "Compozer home", src: "img/mark.svg", width: 32, height: 32 },
      copyright: `Rehash Compozer © ${new Date().getFullYear()}`,
    },
    colorMode: {
      defaultMode: "light",
      disableSwitch: false,
      respectPrefersColorScheme: false,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ["bash", "json"],
    },
  },
};

export default config;
