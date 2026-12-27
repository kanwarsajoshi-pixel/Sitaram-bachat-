```javascript
// यह Netlify Scheduled Function रोज़ सुबह 9:00 बजे (IST) अपने-आप चलता है
// और ड्रॉ की तारीख से 5 दिन पहले, 1 दिन पहले तथा ड्रॉ वाले दिन Meta WhatsApp से मैसेज भेजता है।

const PHONE_NUMBER_ID = '1524787957390691';
const ACCESS_TOKEN = 'EAAaUvU5xuE0BTX8764OvX4goDJ2yTNS2qNtydejecmzf5n3znZCZCnpsaueBwYOpIrChscZAuammB1W4xah3zpENN111V1XcY0BzFFrZAHr2p2Qcepy5zbshtDXiIZB48HZCZAmUm8ZCS7ANXaiZBGQ9qGuZCvYloZClOwjJ19iuOr4tcbD2DyDM4vS5HfrLpvGVFTFOPZA7XaMSL4ZAC4Eg3I7ynZCVtzt7Joa14dJ55N5PLO3MAx9A6rCfcWjlPgi59vGjXv08ZBSzd6FXNd3ZBSsbsGgG';

async function sendMetaTemplate(toPhone, memberName) {
    const res = await fetch(`https://graph.facebook.com/v20.0/${PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${ACCESS_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: toPhone,
            type: 'template',
            template: {
                name: 'kisht_reminder',
                language: { code: 'hi' },
                components: [{
                    type: 'body',
                    parameters: [{ type: 'text', text: String(memberName) }]
                }]
            }
        })
    });
    return res.ok;
}

exports.handler = async () => {
    try {
        // आज की तारीख (भारत समय अनुसार)
        const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const today = nowIST.getDate();

        // Firebase REST API से मुख्य डेटा पढ़ें
        const fbUrl = 'https://firestore.googleapis.com/v1/projects/shri-sitaram-bachat/databases/(default)/documents/app_data/main_state';
        const fbRes = await fetch(fbUrl);
        if (!fbRes.ok) {
            return { statusCode: 200, body: 'Firebase data not found' };
        }
        const fbDoc = await fbRes.json();
        const fields = fbDoc.fields || {};
        const drawDay = Number(fields.settings?.mapValue?.fields?.drawDay?.integerValue || 5);
        const diff = drawDay - today;

        // सिर्फ़ 5 दिन पहले, 1 दिन पहले, या ड्रॉ वाले दिन ही मैसेज भेजें
        if (diff !== 5 && diff !== 1 && diff !== 0) {
            return { statusCode: 200, body: `No reminder needed today (diff=${diff})` };
        }

        const membersArr = fields.members?.arrayValue?.values || [];
        let sentCount = 0;

        for (const item of membersArr) {
            const mf = item.mapValue?.fields || {};
            const name = mf.name?.stringValue || 'सदस्य';
            const rawPhone = String(mf.phone?.stringValue || '').replace(/\D/g, '');
            if (rawPhone.length === 10) {
                const ok = await sendMetaTemplate('91' + rawPhone, name);
                if (ok) sentCount++;
            }
        }

        return {
            statusCode: 200,
            body: `Sent ${sentCount} WhatsApp reminders for diff=${diff}`
        };
    } catch (err) {
        return { statusCode: 500, body: String(err) };
    }
};

exports.config = {
    schedule: "30 3 * * *"
};
