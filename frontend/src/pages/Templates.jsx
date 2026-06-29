import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import GridOnIcon from "@mui/icons-material/GridOn";
import DownloadIcon from "@mui/icons-material/Download";

import { downloadItemTemplate } from "../api/inventory";
import { downloadBomTemplate } from "../api/bom";
import { brand } from "../theme";

const TEMPLATES = [
  {
    title: "Inventory Upload Template",
    description: "Bulk add/update items in Inventory Master via Excel. Columns: Part Number, Item Description, UOM, Rate, Reorder Level, Barcode, Brand.",
    download: downloadItemTemplate,
  },
  {
    title: "BOM Upload Template",
    description: "Upload a Bill of Materials to run a BOM vs Stock check. Columns: Item Code, Item Description, Required Qty.",
    download: downloadBomTemplate,
  },
];

export default function Templates() {
  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={1}>
        Templates
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={3}>
        Download ready-to-fill Excel templates for bulk uploads. More templates will appear here as
        they're added.
      </Typography>

      <Grid container spacing={2}>
        {TEMPLATES.map((template) => (
          <Grid item xs={12} md={6} key={template.title}>
            <Card>
              <CardContent>
                <Stack direction="row" spacing={2} alignItems="flex-start">
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 2,
                      bgcolor: brand.navy,
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <GridOnIcon />
                  </Box>
                  <Box flex={1}>
                    <Typography variant="h6" fontWeight={700}>
                      {template.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" mb={2}>
                      {template.description}
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<DownloadIcon />}
                      onClick={() => template.download()}
                    >
                      Download
                    </Button>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
