export function normalizeCueCommand(input:string){
  const text=input.trim().replace(/[।.!?]+$/,'').replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406))
  const commands:Record<string,string>={
    'हाँ':'confirm','हां':'confirm','हाँ पुष्टि करें':'confirm','पुष्टि करें':'confirm','haan':'confirm','haan confirm':'confirm',
    'रद्द करें':'cancel','रहने दो':'cancel','cancel karo':'cancel',
    'जीमेल स्कैन करो':'scan my gmail','मेरा जीमेल स्कैन करो':'scan my gmail','gmail scan karo':'scan my gmail',
    'हर घंटे जीमेल स्कैन चालू करो':'enable hourly gmail scanning','gmail scanning chalu karo':'enable hourly gmail scanning',
    'हर घंटे जीमेल स्कैन बंद करो':'disable hourly gmail scanning','gmail scanning band karo':'disable hourly gmail scanning',
    'अगले महीने कितना खर्च होगा':'next month','agle mahine kitna kharch hoga':'next month',
    'आने वाले भुगतान दिखाओ':'upcoming payments','upcoming payments dikhao':'upcoming payments',
    'तीन दिन पहले याद दिलाना':'remind me three days before renewal','teen din pehle yaad dilana':'remind me three days before renewal'
  }
  return commands[text.toLowerCase()]??text
}
