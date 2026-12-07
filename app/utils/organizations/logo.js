const logoUpload = { name: "logoFile", maxBytes: 1024 * 1024 };
const pngSignature = Buffer.from("89504e470d0a1a0a", "hex");

function logoType(bytes) {
  if (!Buffer.isBuffer(bytes)) return;
  if (
    bytes.length >= 45 &&
    bytes.subarray(0, 8).equals(pngSignature) &&
    bytes.toString("ascii", 12, 16) === "IHDR" &&
    bytes.toString("ascii", bytes.length - 8, bytes.length - 4) === "IEND"
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    bytes.readUInt16BE(bytes.length - 2) === 0xffd9
  ) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 20 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.readUInt32LE(4) === bytes.length - 8 &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    ["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16))
  ) {
    return "image/webp";
  }
}

function organizationLogoUrl(organization) {
  if (organization?.hasLogoFile) {
    return `/api/organizations/${organization.uuid}/logo`;
  }
  return organization?.logoUrl;
}

module.exports = { logoUpload, logoType, organizationLogoUrl };
