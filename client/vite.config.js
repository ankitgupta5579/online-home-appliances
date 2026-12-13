import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function preloadBrandFonts() {
  return {
    name: "nivaas-preload-fonts",
    enforce: "post",
    transformIndexHtml(html, ctx) {
      if (!ctx?.bundle) return html;

      const fontLinks = Object.keys(ctx.bundle)
        .filter((fileName) =>
          /(cormorant-garamond-latin-(600|700)|jost-latin-(400|500))-normal.*\.woff2$/.test(
            fileName
          )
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
  plugins: [react(), tailwindcss(), preloadBrandFonts()],
});
