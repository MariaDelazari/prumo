import { describe, expect, it } from "vitest";
import { descreverAparelho } from "./aparelhos.ts";

describe("descreverAparelho", () => {
  it("reconhece navegador e sistema pelo User-Agent", () => {
    expect(
      descreverAparelho(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36",
      ),
    ).toBe("Chrome no Windows");
    expect(
      descreverAparelho(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("Safari no iPhone");
    expect(
      descreverAparelho(
        "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36 Edg/150.0",
      ),
    ).toBe("Edge no Windows");
    expect(descreverAparelho(null)).toBe("Aparelho desconhecido");
  });
});
