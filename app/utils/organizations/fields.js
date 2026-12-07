const { logoType } = require("./logo");

function organizationFields(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120) {
    throw Object.assign(new Error("Enter a valid organization name"), {
      statusCode: 400,
    });
  }
  if (body.logoFile !== undefined) {
    if (!logoType(body.logoFile)) {
      throw Object.assign(new Error("Choose a PNG, JPEG, or WebP image"), {
        code: "INVALID_LOGO_FILE",
        statusCode: 400,
      });
    }
    return { name, logo_url: null, logo_data: body.logoFile };
  }
  if (body.removeLogo === "1") return { name, logo_url: null, logo_data: null };

  return { name };
}

module.exports = { organizationFields };
