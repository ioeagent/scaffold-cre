import JSZip from "jszip";
import type { ProjectFiles } from "./projectGenerator";

const PINATA_JWT = import.meta.env.VITE_PINATA_JWT as string;

const IPFS_GATEWAYS = [
  "https://ipfs.io/ipfs/",
  "https://cloudflare-ipfs.com/ipfs/",
  "https://gateway.pinata.cloud/ipfs/",
];

export async function generateZipBlob(files: ProjectFiles, zipName: string): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder(zipName)!;

  for (const [path, content] of Object.entries(files)) {
    const parts = path.split("/");
    if (parts.length === 1) {
      folder.file(parts[0], content);
    } else {
      let dir = folder;
      for (let i = 0; i < parts.length - 1; i++) {
        dir = dir.folder(parts[i])!;
      }
      dir.file(parts[parts.length - 1], content);
    }
  }

  return zip.generateAsync({ type: "blob" });
}

export async function uploadToIPFS(files: ProjectFiles, zipName: string): Promise<string> {
  const blob = await generateZipBlob(files, zipName);

  const formData = new FormData();
  formData.append("file", blob, `${zipName}.zip`);
  formData.append(
    "pinataMetadata",
    JSON.stringify({ name: zipName, keyvalues: { source: "scaffold-cre" } })
  );
  formData.append(
    "pinataOptions",
    JSON.stringify({ cidVersion: 1 })
  );

  const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: { Authorization: `Bearer ${PINATA_JWT}` },
    body: formData,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Pinata upload failed: ${err}`);
  }

  const { IpfsHash } = await res.json();
  return IpfsHash as string;
}

export function buildRemixUrl(cid: string): string {
  return `https://remix.ethereum.org/#cre-ipfs=${cid}`;
}

export function buildRemixDesktopUrl(cid: string): string {
  return `remix://open?cre-ipfs=${cid}`;
}

/** Fetch a CID from the first responding gateway */
export async function fetchFromIPFS(cid: string): Promise<ArrayBuffer> {
  return Promise.any(
    IPFS_GATEWAYS.map((gateway) =>
      fetch(`${gateway}${cid}`).then((r) => {
        if (!r.ok) throw new Error(`Gateway ${gateway} returned ${r.status}`);
        return r.arrayBuffer();
      })
    )
  );
}

export async function unpinFromIPFS(cid: string): Promise<void> {
  await fetch(`https://api.pinata.cloud/pinning/unpin/${cid}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${PINATA_JWT}` },
  });
}
