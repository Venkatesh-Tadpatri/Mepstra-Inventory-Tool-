import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";

import { fetchItemSymbolUrl } from "../../api/inventory";

export default function SymbolImage({ itemId, kind = "barcode", height = 70 }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let objectUrl;
    let cancelled = false;
    setUrl(null);
    if (!itemId) return undefined;
    fetchItemSymbolUrl(itemId, kind).then((u) => {
      if (cancelled) {
        window.URL.revokeObjectURL(u);
        return;
      }
      objectUrl = u;
      setUrl(u);
    });
    return () => {
      cancelled = true;
      if (objectUrl) window.URL.revokeObjectURL(objectUrl);
    };
  }, [itemId, kind]);

  if (!itemId) return null;
  if (!url) {
    return (
      <Box display="flex" alignItems="center" justifyContent="center" sx={{ height }}>
        <CircularProgress size={20} />
      </Box>
    );
  }
  return <img src={url} alt="barcode" style={{ height, display: "block", margin: "0 auto" }} />;
}
