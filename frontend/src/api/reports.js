import apiClient from "./client";

function saveBlob(data, filename) {
  const url = window.URL.createObjectURL(new Blob([data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function downloadReport(path, filename) {
  const response = await apiClient.get(path, { responseType: "blob" });
  saveBlob(response.data, filename);
}

export async function downloadReportWithBody(path, filename, payload) {
  const response = await apiClient.post(path, payload, { responseType: "blob" });
  saveBlob(response.data, filename);
}

// Opens the PDF in a new tab instead of silently saving it, so the user can review it
// (and use the browser's own print button/dialog) before anything gets printed.
export async function openReportWithBody(path, payload) {
  const response = await apiClient.post(path, payload, { responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  window.open(url, "_blank");
}
