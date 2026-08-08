// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { mountCompozer } from "../src/overlay";

describe("mountCompozer", () => {
  afterEach(() => {
    document.body.replaceChildren();
    document.head.querySelectorAll("[data-rehash-compozer-styles]").forEach((node) => node.remove());
  });

  it("mounts first in body and keeps Tailwind styles inside a shadow root", () => {
    const application = document.createElement("main");
    application.id = "application";
    document.body.append(application);

    const unmount = mountCompozer();
    const host = document.body.firstElementChild;

    expect(host?.tagName).toBe("REHASH-COMPOZER");
    expect(host?.nextElementSibling).toBe(application);
    expect(host?.shadowRoot).not.toBeNull();
    expect(host?.shadowRoot?.querySelector("[data-rehash-compozer-mount]")).not.toBeNull();

    const shadowStyle = host?.shadowRoot?.querySelector<HTMLStyleElement>(
      "style[data-rehash-compozer-styles]",
    );
    expect(shadowStyle?.textContent).toContain(".bg-blue-600");
    expect(document.head.querySelector("style[data-rehash-compozer-styles]")).toBeNull();

    unmount();
    expect(document.querySelector("rehash-compozer")).toBeNull();
  });
});
