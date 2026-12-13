const hindiPhrases:Record<string,string>={
  'Upcoming payments in 30 days':'अगले 30 दिनों के भुगतान',
  'Next calendar month':'अगले कैलेंडर महीने का अनुमान',
  '365-day forecast':'365 दिनों का अनुमान',
  'Projected charges avoided over 365 days':'रद्द करने पर 365 दिनों में संभावित बचत',
  'No confirmed charges':'कोई पुष्ट शुल्क नहीं है',
  'incomplete billing details excluded':'अधूरी बिलिंग जानकारी शामिल नहीं है',
  'No confirmed trial expirations in the next 30 days.':'अगले 30 दिनों में किसी ट्रायल की समाप्ति की पुष्टि नहीं है।',
  'No recorded price increases.':'कीमत में कोई दर्ज वृद्धि नहीं है।',
  'No recorded price decreases.':'कीमत में कोई दर्ज कमी नहीं है।',
  'Could not save the change.':'बदलाव सहेजा नहीं जा सका।',
  'Could not confirm the change.':'बदलाव की पुष्टि नहीं हो सकी।',
  'Could not confirm the new subscription.':'नई सदस्यता की पुष्टि नहीं हो सकी।',
  'Could not confirm hourly scanning.':'हर घंटे स्कैन की पुष्टि नहीं हो सकी।',
  'Scanned one page. Open Gmail imports to review and confirm candidates.':'एक पृष्ठ स्कैन हुआ। मिले परिणामों की समीक्षा और पुष्टि के लिए जीमेल आयात खोलें।',
  'Could not scan Gmail. Check your connection in Settings.':'जीमेल स्कैन नहीं हुआ। सेटिंग्स में कनेक्शन जाँचें।',
  'This subscription already exists.':'यह सदस्यता पहले से मौजूद है।',
  'Sign in to add a subscription.':'सदस्यता जोड़ने के लिए साइन इन करें।',
  'Sign in to change a saved subscription.':'सदस्यता बदलने के लिए साइन इन करें।',
  'Subscription saved.':'सदस्यता सहेज ली गई है।',
  'Change saved.':'बदलाव सहेज लिया गया है।',
  'Already saved.':'यह बदलाव पहले से सहेजा गया है।',
  'Hourly Gmail scanning enabled.':'हर घंटे जीमेल स्कैन चालू है।',
  'Hourly Gmail scanning disabled.':'हर घंटे जीमेल स्कैन बंद है।',
  'Next month:':'अगले महीने:',
  'Over budget by':'बजट से अधिक राशि',
  'Within the stated budget.':'यह आपके बताए बजट के भीतर है।',
  'before renewal.':'नवीनीकरण से पहले।',
  'Incomplete billing records excluded.':'अधूरी बिलिंग जानकारी शामिल नहीं है।',
}
export function localizeCue(text:string,language:string){
  if(language!=='hi-IN')return text
  return Object.entries(hindiPhrases).reduce((answer,[original,translation])=>answer.split(original).join(translation),text)
}
