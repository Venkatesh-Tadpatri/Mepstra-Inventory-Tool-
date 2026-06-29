import Box from "@mui/material/Box";
import logoSrc from "./MEPstra_logo.png";
import { brand } from "../theme";

// Original asset is 9600x2100 with pure white letter strokes on a fully
// transparent background, so it only reads clearly over a dark backdrop.
const ASPECT_RATIO = 9600 / 2100;
const TAGLINE_VISIBLE_RATIO = 0.62; // fraction of the image height above the cursive tagline (measured via pixel analysis)

const HEIGHTS = { small: 26, medium: 46, large: 64 };

export default function Logo({ size = "medium", tagline = true, backdrop = true }) {
  const visibleHeight = HEIGHTS[size] || HEIGHTS.medium;

  const cropRatio = tagline ? 1 : TAGLINE_VISIBLE_RATIO;
  const renderedHeight = visibleHeight / cropRatio;
  const renderedWidth = renderedHeight * ASPECT_RATIO;

  // The container is sized to the full (uncropped) rendered width so only
  // the bottom tagline strip gets clipped, never the right edge of the letters.
  const image = (
    <Box sx={{ height: visibleHeight, width: renderedWidth, overflow: "hidden", display: "block" }}>
      <Box
        component="img"
        src={logoSrc}
        alt="Mepstra - Partner for your Success"
        sx={{ height: renderedHeight, width: renderedWidth, display: "block", objectFit: "contain" }}
      />
    </Box>
  );

  if (!backdrop) return image;

  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        bgcolor: brand.navy,
        borderRadius: 2,
        px: `${Math.round(visibleHeight * 0.3)}px`,
        py: `${Math.round(visibleHeight * 0.18)}px`,
      }}
    >
      {image}
    </Box>
  );
}
