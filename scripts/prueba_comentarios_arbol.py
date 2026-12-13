"""Comprueba que el convertidor ignora los comentarios del árbol.

Uso: python scripts/prueba_comentarios_arbol.py
Requisitos: recursos/diagramas/arbol-web/specs/comentarios-en-el-arbol.md
"""

import unittest

from convertir_posturas_creencias import TREE_HEADER, extract_tree_items


def leer(*lineas: str) -> list[tuple[int, int, str]]:
    items = extract_tree_items("\n".join((TREE_HEADER, *lineas)))
    return [(item.line_number, item.indent, item.text) for item in items]


class ComentariosEnElArbol(unittest.TestCase):
    def test_rama_en_varias_lineas(self):
        self.assertEqual(
            leer("- A -> ¿Uno?", "<!--", "- B -> ¿Dos?", "# Título", "  - Sí: C", "-->", "  - No: D"),
            [(2, 0, "A -> ¿Uno?"), (8, 2, "No: D")],
        )

    def test_linea_completa(self):
        self.assertEqual(
            leer("- A -> ¿Uno?", "<!--  - Sí: B -->", "  - No: C"),
            [(2, 0, "A -> ¿Uno?"), (4, 2, "No: C")],
        )

    def test_comentario_dentro_de_una_linea(self):
        self.assertEqual(
            leer("  - Sí: B <!-- nota --><!-- otra -->{Grupo}", "  - No: C <!-- abre", "cierra -->  - Tal vez: D"),
            [(2, 2, "Sí: B {Grupo}"), (3, 2, "No: C"), (4, 2, "Tal vez: D")],
        )

    def test_comentario_sin_cerrar(self):
        with self.assertRaisesRegex(ValueError, "línea 3"):
            leer("- A -> ¿Uno?", "<!--", "  - Sí: B")


if __name__ == "__main__":
    unittest.main()
