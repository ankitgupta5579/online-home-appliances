import { useEffect } from "react";
import { brand } from "../config/brand";

/**
 * Sets document.title following `{Page} | Nivaas` (or default title when omitted).
 * @param {string} [pageTitle]
 */
export function usePageTitle(pageTitle) {
  useEffect(() => {
    document.title = pageTitle
      ? `${pageTitle} | ${brand.name}`
      : `${brand.name} | ${brand.tagline.replace(/\.$/, "")}`;
  }, [pageTitle]);
}
