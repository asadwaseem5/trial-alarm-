const admin = require('firebase-admin');
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

async function checkAlarms() {
  const nowMillis = Date.now();
  const snapshot = await db.collection('trials')
    .where('sent', '==', false)
    .get();

  for (const doc of snapshot.docs) {
    const data = doc.data();
    const notifyMillis = data.notifyAt ? data.notifyAt.toMillis() : 0;

    if (notifyMillis <= nowMillis) {
      if (data.fcmToken) {
        await admin.messaging().send({
          token: data.fcmToken,
          notification: {
            title: '⏰ TrialAlarm: Cancel Today!',
            body: `Your ${data.serviceName} free trial ends in 24 hours!`
          }
        });
      }
      await doc.ref.update({ sent: true });
    }
  }
}
checkAlarms();
