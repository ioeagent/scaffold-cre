import { useState } from "react";
import type { Node, Edge } from "reactflow";
import { Modal } from "./Modal";
import { generateProject } from "../utils/projectGenerator";
import { downloadProjectZip } from "../utils/downloadZip";
import { uploadToIPFS, buildRemixUrl } from "../utils/ipfsUpload";
import type { AnyNodeData } from "../types";

type ExportModalProps = {
  workflowName: string;
  workflowDescription: string;
  nodes: Node<AnyNodeData>[];
  edges: Edge[];
  onClose: () => void;
};

type OpenInRemixState = "idle" | "uploading" | "done" | "error";

export function ExportModal({
  workflowName,
  workflowDescription,
  nodes,
  edges,
  onClose,
}: ExportModalProps) {
  const nameSlug = workflowName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "my-workflow";
  const wfSlug = "workflow-" + nameSlug;
  const zipName = "CRE-" + nameSlug;
  const [activeFile, setActiveFile] = useState(`${wfSlug}/workflow.ts`);
  const [downloading, setDownloading] = useState(false);
  const [openInRemixState, setOpenInRemixState] = useState<OpenInRemixState>("idle");
  const [openInRemixError, setOpenInRemixError] = useState<string>("");
  const [remixUrl, setRemixUrl] = useState<string>("");

  const files = generateProject(workflowName, workflowDescription, nodes, edges);
  const fileNames = Object.keys(files);

  async function handleDownload() {
    setDownloading(true);
    try {
      await downloadProjectZip(files, zipName);
    } finally {
      setDownloading(false);
    }
  }

  async function handleOpenInRemix() {
    setOpenInRemixState("uploading");
    setOpenInRemixError("");
    setRemixUrl("");
    try {
      const cid = await uploadToIPFS(files, zipName);
      const url = buildRemixUrl(cid);
      setRemixUrl(url);
      setOpenInRemixState("done");
      window.open(url, "_blank", "noopener");
    } catch (err) {
      setOpenInRemixError(err instanceof Error ? err.message : String(err));
      setOpenInRemixState("error");
    }
  }

  return (
    <Modal title="Export TypeScript Project" onClose={onClose}>
      <div className="export-modal">
        <div className="export-modal__hint">
          A CRE TypeScript project scaffold based on your workflow.
          Search for <code>TODO</code> in the generated files to complete the implementation.
        </div>

        <div className="export-modal__layout">
          {/* File tree */}
          <div className="export-modal__tree">
            {fileNames.map((f) => (
              <button
                key={f}
                className={`export-modal__file ${activeFile === f ? "export-modal__file--active" : ""}`}
                onClick={() => setActiveFile(f)}
              >
                {f}
              </button>
            ))}
          </div>

          {/* File preview */}
          <pre className="export-modal__preview">
            <code>{files[activeFile]}</code>
          </pre>
        </div>

        {/* Open in Remix status */}
        {openInRemixState === "error" && (
          <div className="export-modal__status export-modal__status--error">
            ❌ Upload failed: {openInRemixError}
          </div>
        )}
        {openInRemixState === "done" && remixUrl && (
          <div className="export-modal__status export-modal__status--success">
            ✅ Uploaded!{" "}
            <a href={remixUrl} target="_blank" rel="noopener noreferrer">
              Open in Remix
            </a>{" "}
            (link also opened in a new tab)
          </div>
        )}

        <div className="form__actions" style={{ marginTop: 12 }}>
          <button
            className="btn btn--primary"
            onClick={handleOpenInRemix}
            disabled={openInRemixState === "uploading"}
            title="Upload to IPFS and open directly in Remix IDE"
          >
            {openInRemixState === "uploading" ? "Uploading to IPFS…" : "🔗 Open in Remix IDE"}
          </button>
          <button
            className="btn"
            onClick={async () => { await handleDownload(); onClose(); }}
            disabled={downloading}
          >
            {downloading ? "Preparing…" : `⬇️ Download ${zipName}.zip`}
          </button>
          <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}
