import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({ region: process.env.AWS_REGION });

export async function getUploadPresignedUrl({ key, contentType, expiresSeconds = 900 }) {
  const cmd = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    ContentType: contentType,
    ACL: "private"
  });
  return await getSignedUrl(s3, cmd, { expiresIn: expiresSeconds });
}
