/* ログインと同期に使う Firebase の設定
   README の「ログインと同期を使えるようにする」の手順で Firebase のプロジェクトを作り、
   Firebase コンソールに出る firebaseConfig の中身を、いちばん下の行の null と置き換えます。
   この値は公開されても問題ありません（データはセキュリティルールで、ログインした本人だけが読み書きできます）。

   例：
   window.SF_FIREBASE = window.SF_FIREBASE || {
     apiKey: "AIza....",
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project",
     appId: "1:1234567890:web:abcdef"
   };
*/
window.SF_FIREBASE = window.SF_FIREBASE || {
  apiKey: "AIzaSyDNskabetX5VRq2bwiYzA2J_oTRFl6jF_s",
  authDomain: "study-a8389.firebaseapp.com",
  projectId: "study-a8389",
  storageBucket: "study-a8389.firebasestorage.app",
  messagingSenderId: "329044829219",
  appId: "1:329044829219:web:a6a46fedd9f68e2bfe7d96"
};
