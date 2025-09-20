import { SESClient, SendTemplatedEmailCommand } from '@aws-sdk/client-ses';

const ses = new SESClient({ region: process.env.AWS_REGION });

// vendor: { vendor, payment }
export async function sendRegistrationEmail(toEmail, context) {
  try {
    const params = {
      Source: process.env.SES_FROM_EMAIL,
      Destination: { ToAddresses: [ toEmail ] },
      Template: 'VendorRegistrationSuccess', // create this template in SES console
      TemplateData: JSON.stringify(context)
    };
    const cmd = new SendTemplatedEmailCommand(params);
    await ses.send(cmd);
    console.log('sent registration email to', toEmail);
  } catch (err) {
    console.error('SES send error', err);
  }
}
