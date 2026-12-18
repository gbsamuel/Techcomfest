import localFont from "next/font/local";

export const accountFont = localFont({
  src: "../app/fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-plus-jakarta",
});

export const accountPanel = "nw-glass rounded-[24px] p-5 sm:p-6";
export const accountInput = "nw-glass h-[50px] w-full min-w-0 rounded-[16px] px-4 text-[17px] text-ink outline-none placeholder:text-faint focus-visible:ring-2 focus-visible:ring-accent";
export const accountButton = "nw-btn nw-btn-primary h-[50px] text-[16px]";
