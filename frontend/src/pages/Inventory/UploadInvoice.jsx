import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import GridOnIcon from "@mui/icons-material/GridOn";

import InvoiceUploadPanel from "./InvoiceUploadPanel";
import ExcelUploadPanel from "./ExcelUploadPanel";
import UploadHistoryTable from "./UploadHistoryTable";

export default function UploadInvoice() {
  const [tab, setTab] = useState("invoice");

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={1}>
        Upload Inventory
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab value="invoice" label="From Invoice (PDF)" icon={<ReceiptLongIcon />} iconPosition="start" />
        <Tab value="excel" label="From Excel / CSV" icon={<GridOnIcon />} iconPosition="start" />
      </Tabs>

      {tab === "invoice" ? <InvoiceUploadPanel /> : <ExcelUploadPanel />}

      <UploadHistoryTable />
    </Box>
  );
}
