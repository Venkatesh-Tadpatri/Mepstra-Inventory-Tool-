import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Grow from "@mui/material/Grow";

export default function ScrollReveal({ children, timeout = 600, delay = 0, sx }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Box ref={ref} sx={sx}>
      <Grow in={visible} timeout={timeout} style={{ transitionDelay: visible ? `${delay}ms` : "0ms" }}>
        <Box>{children}</Box>
      </Grow>
    </Box>
  );
}
