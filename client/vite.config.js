import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function preloadDisplayFonts() {
  return {
    name: "nivaas-preload-display-fonts",
    enforce: "post",
    transformIndexHtml(html, ctx) {
      if (!ctx?.bundle) return html;

      const fontLinks = Object.keys(ctx.bundle)
        .filter((fileName) =>
          /playfair-display-latin-(600|700)-normal.*\.woff2$/.test(fileName)
        )
        .map(
          (fileName) =>
            `    <link rel="preload" as="font" type="font/woff2" crossorigin href="/${fileName}" />`
        );

      if (fontLinks.length === 0) return html;
      return html.replace("</head>", `${fontLinks.join("\n")}\n  </head>`);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadDisplayFonts()],
});
