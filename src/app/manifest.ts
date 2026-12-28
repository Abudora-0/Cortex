import type { MetadataRoute } from "next";

// Lets phones add Cortex to the home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cortex",
    short_name: "Cortex",
    description: "LMS marks, GPA, timetable and notes for UET students.",
    start_url: "/",
    display: "standalone",
    background_color: "#9b2242",
    theme_color: "#9b2242",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
