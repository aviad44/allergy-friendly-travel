
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { cleanReplyToEmail, escapeHtml } from "./email.ts";

// Initialize Resend with API key
const resendApiKey = Deno.env.get("RESEND_API_KEY");
console.log("RESEND_API_KEY defined:", resendApiKey ? "Yes" : "No");

const resend = new Resend(resendApiKey);

// Sender for the notification to the site owner. Prefer an address on the
// verified Resend domain (news.allergy-free-travel.com, same domain as
// NEWSLETTER_FROM); Resend's shared onboarding@resend.dev only works as long
// as the recipient is the Resend account owner.
const OWNER_NOTIFY_FROM =
  Deno.env.get("CONTACT_FROM") ||
  Deno.env.get("NEWSLETTER_FROM") ||
  "Allergy Free Travel <onboarding@resend.dev>";

// The visitor's copy keeps the shared test sender on purpose: Resend refuses
// to send it to anyone but the account owner, so visitors get no automatic
// email until the owner decides to turn that on (it would let anyone make the
// site email any address).
const VISITOR_COPY_FROM = "Allergy Free Travel <onboarding@resend.dev>";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  console.log("📨 Contact form request received");
  
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    console.log("✅ Handling CORS preflight request");
    return new Response(null, { headers: corsHeaders });
  }

  try {
    let requestData;
    try {
      requestData = await req.json();
      const { name, email, message } = requestData;
      console.log("✅ Request data parsed");

      // Validate required fields
      if (!name || !email || !message) {
        console.error("❌ Missing required fields", { name: name ? "provided" : "missing", email: email ? "provided" : "missing", message: message ? "provided" : "missing" });
        return new Response(
          JSON.stringify({ 
            error: "Missing required fields: name, email, and message are required",
            success: false 
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      // Debug Resend API key
      console.log("📧 Attempting to use Resend with API key status:", !!resendApiKey);
      
      if (!resendApiKey) {
        console.error("❌ RESEND_API_KEY is not defined");
        return new Response(
          JSON.stringify({ 
            error: "Server configuration error: Resend API key is missing",
            success: false
          }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      // Reply-To = the visitor, so pressing Reply on the notification answers
      // them and not the sending address. Skipped if the address isn't a
      // single valid email.
      const replyTo = cleanReplyToEmail(email);
      if (!replyTo) {
        console.warn("⚠️ Submitted email is not a valid address; notification goes without Reply-To");
      }
      const safeName = escapeHtml(name);
      const safeEmail = escapeHtml(email);
      const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

      // Send email to admin
      console.log("📧 Sending admin email to aviad44@gmail.com...");
      try {
        const adminEmailResponse = await resend.emails.send({
          from: OWNER_NOTIFY_FROM,
          to: ["aviad44@gmail.com"],
          ...(replyTo ? { reply_to: replyTo } : {}),
          subject: "New Contact Form Submission - Allergy Free Travel",
          html: `
            <h2>New Contact Form Submission</h2>
            <p><strong>Name:</strong> ${safeName}</p>
            <p><strong>Email:</strong> ${safeEmail}</p>
            <p><strong>Message:</strong></p>
            <p>${safeMessage}</p>
            ${replyTo ? "" : "<p><em>The email address above did not look valid, so Reply will not reach the visitor.</em></p>"}
          `,
        });

        console.log("✅ Admin email sent response:", JSON.stringify(adminEmailResponse));
        
        // If there was an error in the response
        if ('error' in adminEmailResponse && adminEmailResponse.error) {
          console.error("❌ Resend API error:", adminEmailResponse.error);
          return new Response(
            JSON.stringify({ 
              error: `Email service error: ${JSON.stringify(adminEmailResponse.error)}`,
              success: false
            }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        // Send confirmation email to user
        console.log("📧 Sending user confirmation email...");
        let userEmailResponse;
        try {
          if (!replyTo) throw new Error("Invalid visitor email; confirmation not sent");
          userEmailResponse = await resend.emails.send({
            from: VISITOR_COPY_FROM,
            to: [replyTo],
            subject: "We've received your message - Allergy Free Travel",
            html: `
              <h2>Thank you for contacting Allergy Free Travel!</h2>
              <p>Dear ${safeName},</p>
              <p>We've received your message and will get back to you as soon as possible.</p>
              <p>Here's a copy of your message:</p>
              <p>${safeMessage}</p>
              <p>Best regards,</p>
              <p>The Allergy Free Travel Team</p>
            `,
          });

          console.log("✅ User confirmation email sent response:", JSON.stringify(userEmailResponse));
          
          // If there was an error in the user email response
          if ('error' in userEmailResponse && userEmailResponse.error) {
            console.error("⚠️ User email had error but admin email was sent:", userEmailResponse.error);
          }

        } catch (userEmailError) {
          console.error("❌ Error sending user confirmation email:", userEmailError);
          // We don't throw here because we still want to return success if admin email was sent
          userEmailResponse = { error: userEmailError.message || "Failed to send confirmation email" };
        }

        return new Response(
          JSON.stringify({ 
            success: true,
            message: "Contact form submitted successfully",
            adminEmailId: adminEmailResponse.id,
            userEmailStatus: userEmailResponse?.error ? "failed" : "sent"
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      } catch (emailError) {
        console.error("❌ Error sending admin email:", emailError);
        return new Response(
          JSON.stringify({ 
            error: emailError instanceof Error ? emailError.message : "Failed to send email",
            success: false
          }),
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    } catch (parseError) {
      console.error("❌ Failed to parse request body:", parseError);
      return new Response(
        JSON.stringify({ 
          error: "Invalid request body", 
          details: parseError instanceof Error ? parseError.message : 'Unknown parsing error',
          success: false
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
  } catch (error) {
    console.error('❌ Error in send-contact-email function:', error);
    return new Response(
      JSON.stringify({ 
        error: "An unexpected error occurred",
        details: error instanceof Error ? error.message : 'Unknown error',
        success: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
