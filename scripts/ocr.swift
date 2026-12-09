import Foundation
import Vision
import AppKit

// macOS Vision OCR helper for extract-fabric-catalogue.py.
// Usage: swiftc -O ocr.swift -o ocr && ./ocr img1.png img2.png  -> "== path", then "x y<TAB>text" per line, top to bottom
for path in CommandLine.arguments.dropFirst() {
    guard let image = NSImage(contentsOfFile: path),
          let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
        print("== \(path)\n!! unreadable")
        continue
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([request])
    print("== \(path)")
    let obs = (request.results ?? []).sorted {
        let a = $0.boundingBox, b = $1.boundingBox
        if abs(a.midY - b.midY) > 0.02 { return a.midY > b.midY }
        return a.minX < b.minX
    }
    for o in obs {
        if let t = o.topCandidates(1).first {
            let b = o.boundingBox
            print(String(format: "%.3f %.3f\t%@", b.minX, 1 - b.midY, t.string))
        }
    }
}
