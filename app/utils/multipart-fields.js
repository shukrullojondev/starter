async function readMultipartFields(request, jsonFields = [], upload) {
  if (!request.isMultipart()) return request.body;

  const { bodyLimit } = request.routeOptions;
  const fields = Object.create(null);
  let size = 0;

  try {
    const parts = request.parts({
      limits: {
        files: upload ? 1 : 0,
        fields: 8,
        fieldSize: bodyLimit,
        fileSize: upload ? upload.maxBytes : 0,
      },
    });
    for await (const part of parts) {
      const { fieldname, value } = part;
      if (part.type === "file") {
        if (fieldname !== upload?.name || Object.hasOwn(fields, fieldname)) {
          part.file.resume();
          throw new Error("Invalid multipart file field");
        }
        const bytes = await part.toBuffer();
        if (part.filename || bytes.length) fields[fieldname] = bytes;
        continue;
      }
      if (typeof value !== "string" || Object.hasOwn(fields, fieldname)) {
        throw new Error("Invalid multipart field");
      }
      size += Buffer.byteLength(fieldname) + Buffer.byteLength(value);
      if (part.fieldnameTruncated || part.valueTruncated || size > bodyLimit) {
        throw Object.assign(new Error("Form fields are too large"), {
          statusCode: 413,
        });
      }
      fields[fieldname] = jsonFields.includes(fieldname)
        ? JSON.parse(value)
        : value;
    }
  } catch (error) {
    if (error.statusCode) throw error;
    throw Object.assign(new Error("Invalid multipart form"), { statusCode: 400 });
  }

  return fields;
}

module.exports = { readMultipartFields };
