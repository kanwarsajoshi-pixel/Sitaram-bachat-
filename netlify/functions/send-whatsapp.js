/**
* Netlify Function: WhatsApp Cloud API proxy.
 * Credentials are read only from Netlify environment variables.
 */
exports.handler = async function (event) {
    const headers = { 'Content-Type': 'application/json' };
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, headers, body: JSON.stringify({ success: false, error: 'केवल POST रिक्वेस्ट मान्य है।' }) };
    }

    try {
        const token = process.env.WHATSAPP_TOKEN;
        const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
        if (!token || !phoneNumberId) {
            return { statusCode: 500, headers, body: JSON.stringify({ success: false, error: 'Netlify में WhatsApp की WHATSAPP_TOKEN और WHATSAPP_PHONE_NUMBER_ID सेटिंग पूरी नहीं है।' }) };
        }

        const payload = JSON.parse(event.body || '{}');
        const phoneDigits = String(payload.phone || '').replace(/\D/g, '').slice(-10);
        const templateName = String(payload.templateName || 'kisht_reminder');
        const allowedTemplates = new Set(['kisht_reminder', 'token_winner', 'kisht_receipt']);

        if (phoneDigits.length !== 10) {
            return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: 'सही 10 अंकों का मोबाइल नंबर दर्ज करें।' }) };
        }
        if (!allowedTemplates.has(templateName)) {
            return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: 'यह WhatsApp टेम्पलेट मान्य नहीं है।' }) };
        }

        const parameters = Array.isArray(payload.parameters) ? payload.parameters : [];
        const expectedCount = templateName === 'token_winner' ? 3 : (templateName === 'kisht_receipt' ? 4 : 5);
        if (parameters.length !== expectedCount) {
            return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: `टेम्पलेट ${templateName} के लिए ${expectedCount} पैरामीटर आवश्यक हैं।` }) };
        }

        const metaBody = {
            messaging_product: 'whatsapp',
            to: '91' + phoneDigits,
            type: 'template',
            template: {
                name: templateName,
                language: { code: 'hi' },
                components: [{
                    type: 'body',
                    parameters: parameters.map(value => ({ type: 'text', text: String(value ?? '-') }))
                }]
            }
        };

        const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(metaBody)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            console.error('WhatsApp Cloud API error:', data.error?.message || response.status);
            return { statusCode: 502, headers, body: JSON.stringify({ success: false, error: data.error?.message || 'WhatsApp से मैसेज नहीं भेजा जा सका।' }) };
        }
        return { statusCode: 200, headers, body: JSON.stringify({ success: true, messageId: data.messages?.[0]?.id || null }) };
    } catch (err) {
        console.error('send-whatsapp error:', err);
        return { statusCode: 500, headers, body: JSON.stringify({ success: false, error: 'WhatsApp मैसेज भेजते समय सर्वर त्रुटि आई।' }) };
    }
};
