import "server-only"
import QRCode from "qrcode"

/**
 * 정기후원 신청 링크를 QR 코드 SVG 문자열로 만든다.
 * 링크는 운영 설정 검증(view.hyosungcms.co.kr, https)을 통과한 값만 들어온다.
 * 실패하면 null을 돌려주고, 화면에서는 QR 버튼을 숨긴다.
 */
export async function createCmsQrSvg(url: string | null | undefined): Promise<string | null> {
  if (!url) return null
  try {
    return await QRCode.toString(url, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 1,
      color: { dark: "#1f2328", light: "#ffffff" },
    })
  } catch {
    return null
  }
}
