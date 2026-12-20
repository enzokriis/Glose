// Aperçu de l'icône d'une application telle que macOS l'affiche (Finder, Dock), en clair et en sombre.
// Sur macOS 26 et suivants, c'est le système qui dessine l'icône en calques (verre, reflets) : cet aperçu le montre.
// Usage : swift design/icone/apercu.swift chemin/vers/App.app prefixe-de-sortie
import AppKit

let args = CommandLine.arguments
guard args.count == 3 else { print("usage : apercu.swift App.app prefixe"); exit(2) }
guard FileManager.default.fileExists(atPath: args[1]) else { print("introuvable : \(args[1])"); exit(1) }
let icone = NSWorkspace.shared.icon(forFile: args[1])

func enregistrer(_ apparence: NSAppearance.Name, _ cote: Int, _ chemin: String) {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: cote, pixelsHigh: cote, bitsPerSample: 8,
                               samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                               bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    NSAppearance(named: apparence)!.performAsCurrentDrawingAppearance {
        icone.draw(in: NSRect(x: 0, y: 0, width: cote, height: cote), from: .zero, operation: .sourceOver, fraction: 1)
    }
    NSGraphicsContext.restoreGraphicsState()
    guard let png = rep.representation(using: .png, properties: [:]) else { print("rendu impossible : \(chemin)"); exit(1) }
    do { try png.write(to: URL(fileURLWithPath: chemin)) } catch { print("écriture impossible (\(chemin)) : \(error.localizedDescription)"); exit(1) }
    print("écrit : \(chemin)")
}

for cote in [512, 128, 32] {
    enregistrer(.aqua, cote, "\(args[2])-clair-\(cote).png")
    enregistrer(.darkAqua, cote, "\(args[2])-sombre-\(cote).png")
}
