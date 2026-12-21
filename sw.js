importScripts('https://gstatic.com');
importScripts('https://gstatic.com');

firebase.initializeApp({
  apiKey: "AIzaSyDfeOe_zeRSvVwrBayma7nlXC4qXmdkH2Y",
  authDomain: "firebaseapp.com",
  projectId: "trialalarm-c0ed6",
  storageBucket: "trialalarm-c0ed6.firebasestorage.app",
  messagingSenderId: "168535821871",
  appId: "1:168535821871:web:fda6964c40bdbe73c300da"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || '⏰ TrialAlarm Reminder';
  const options = {
    body: payload.notification?.body || 'Your free trial ends in 24 hours!',
    icon: '/icon-192.png'
  };
  self.registration.showNotification(title, options);
});
