import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CineFlow AI — Video-to-video transformation" },
      { name: "description", content: "Transform an existing video with AI. Upload your clip, describe your changes and save the result with CineFlow AI." },
      { property: "og:title", content: "CineFlow AI — Video-to-video transformation" },
      { property: "og:description", content: "Restyle your own videos with AI and keep your edits in your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Navigate to="/edit" replace />,
});