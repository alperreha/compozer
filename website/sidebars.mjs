/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  docs: [
    { type: "category", label: "Getting started", collapsible: false, items: ["installation", "usage"] },
    { type: "category", label: "Integrations", collapsible: false, items: ["adapters", "agent-setup"] },
  ],
};

export default sidebars;
