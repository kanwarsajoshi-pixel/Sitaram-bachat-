```javascript
/**
 * Netlify Serverless Function: send-whatsapp.js
 * यह फ़ाइल Meta WhatsApp Cloud API के ज़रिए आपके रजिस्टर्ड नंबर से
 * सीधे ग्राहक को 'kisht_reminder' हिंदी टेम्पलेट मैसेज भेजती है।
 */

exports.handler = async function (event) {
    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: 'केवल POST रिक्वेस्ट मान्य है' })
        };
    }

    try {
        const token = process.env.WHATSAPP_TOKEN;
        const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

        if (!token || !phoneNumberId) {
            return {
                statusCode: 500,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    error: 'Netlify में WHATSAPP_TOKEN या WHATSAPP_PHONE_NUMBER_ID सेट नहीं है।'
                })
            };
        }

        const payload = JSON.parse(event.body || '{}');
        const { phone, name, tokenNo, month, amount, dueDate } = payload;

        if (!phone || !name) {
            return {
                statusCode: 400,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ error: 'मोबाइल नंबर और सदस्य का नाम ज़रूरी है।' })
            };
        }

        const cleanDigits = String(phone).replace(/\D/g, '').slice(-10);
        const toNumber = '91' + cleanDigits;
        const apiUrl = `https://graph.facebook.com/v22.0/${phoneNumberId}/messages`;

        const metaBody = {
            messaging_product: 'whatsapp',
            to: toNumber,
            type: 'template',
            template: {
                name: 'kisht_reminder',
                language: { code: 'hi' },
                components: [
                    {
                        type: 'body',
                        parameters: [
                            { type: 'text', text: String(name) },
                            { type: 'text', text: String(tokenNo || '-') },
                            { type: 'text', text: String(month || '1') },
                            { type: 'text', text: String(amount || '5000') },
                            { type: 'text', text: String(dueDate || '5 तारीख') }
                        ]
                    }
                ]
            }
        };

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(metaBody)
        });

        const data = await response.json();

        if (!response.ok) {
            return {
                statusCode: response.status,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    success: false,
                    error: data.error ? data.error.message : 'Meta API से त्रुटि आई',
                    details: data
                })
            };
        }

        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                success: true,
                messageId: data.messages && data.messages[0] ? data.messages[0].id : null
            })
        };
    } catch (err) {
        return {
            statusCode: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ success: false, error: err.message })
        };
    }
};
