export function prepareSmsMessage(input: string) {
  const text = input.replace(/\r\n?/g, "\n").trim()
  const bytes = [...text].reduce((length, char) => length + (char.charCodeAt(0) < 128 ? 1 : 2), 0)
  const type = bytes <= 90 ? "SMS" as const : "LMS" as const
  let error = ""
  if (!text) error = "문자 내용을 입력해 주세요."
  else if (bytes > 2000) error = "문자 내용은 2,000바이트까지 보낼 수 있습니다."
  else if (/[^\x20-\x7E\n가-힣ㄱ-ㅎㅏ-ㅣ·…“”‘’–—]/u.test(text)) error = "한글, 영문, 숫자와 일반 문장 부호를 사용해 주세요."
  return { text, bytes, type, error }
}
