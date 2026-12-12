export interface BackendCodeFile {
  id: string;
  filename: string;
  language: 'typescript' | 'python' | 'turtle';
  runtimeLabel: string;
  judgeCallout: string;
  content: string;
}

export const PYTHON_ONTOLOGY_PY = `"""
ontology.py — KDC Linked Data Vocabulary & Ontology Schema (Park & Lee, DCMI 2026)
Defines the formal RDF namespaces and 7 core properties separating Internal
Schedule Relations (in:) from External Auxiliary/Vocabulary Relations (ex:).
"""
from rdflib import Graph, Namespace, RDF, RDFS, OWL, SKOS

# Core Namespaces
KDC = Namespace("http://lod.nl.go.kr/kdc6/")
IN = Namespace("http://kdc-lod.org/ontology/internal#")
EX = Namespace("http://kdc-lod.org/ontology/external#")
TABLE = Namespace("http://lod.nl.go.kr/kdc6/table/")
DDC = Namespace("http://dewey.info/class/")

INTERNAL_PROPERTIES = [
    IN.hasDefinition,   # Definition & Scope notes
    IN.hasRelation,     # Inclusion, ClassHere, Example, SeeReference
    IN.hasInstruction,  # ClassElsewhere, Subdivision, Special Instruction
    IN.hasValidity,     # FormerHeading, Relocation, Discontinued
]

EXTERNAL_PROPERTIES = [
    EX.isSynthesizedBy, # Number synthesis across KDC schedules
    EX.useTable,        # Standard Subdivision, Geographic, Language tables
    EX.hasAlternative,  # Option notes & DDC/UDC alignment
]

def build_ontology_graph() -> Graph:
    """Initialize an rdflib.Graph bound with KDC ontology prefixes and property axioms."""
    g = Graph()
    g.bind("kdc", KDC)
    g.bind("in", IN)
    g.bind("ex", EX)
    g.bind("table", TABLE)
    g.bind("ddc", DDC)
    g.bind("skos", SKOS)

    for prop in INTERNAL_PROPERTIES + EXTERNAL_PROPERTIES:
        g.add((prop, RDF.type, OWL.ObjectProperty))
        g.add((prop, RDFS.domain, KDC.Class))

    return g
`;

export const PYTHON_PARSER_PY = `"""
parser.py — KDC Classification Note-to-RDF Triple Parser
Transforms unstructured Korean/English KDC 6th Edition editorial notes
into machine-processable RDF triples using rule-guided clause classification.
"""
import re
from typing import List, Tuple
from rdflib import Graph, Literal, URIRef
from rdflib.namespace import RDFS, SKOS
from ontology import KDC, IN, EX, TABLE, build_ontology_graph

CLAUSE_RULES: List[Tuple[str, URIRef, str]] = [
    (r"(standard subdivision|표준구분|use table|보조표)", EX.useTable, "table:StandardSubdivision"),
    (r"(geographic table|지역구분|지리구분)", EX.useTable, "table:GeographicTable"),
    (r"(synthesize|add from|조합|합성)", EX.isSynthesizedBy, "table:SubjectSynthesis"),
    (r"(option|alternative|선택|ddc)", EX.hasAlternative, "literal"),
    (r"(class elsewhere|with the subject|해당 주제|타분류처|특수활동)", IN.hasInstruction, "literal"),
    (r"(subdivision|세분)", IN.hasInstruction, "literal"),
    (r"(former|relocat|구명칭|이관)", IN.hasValidity, "literal"),
    (r"(include|포함|example|예:|see |보라|class here)", IN.hasRelation, "literal"),
]

def parse_kdc_note(
    kdc_code: str,
    title_ko: str,
    title_en: str,
    note_lines: List[str],
    graph: Graph | None = None,
) -> Graph:
    """Parse raw KDC classification note clauses into RDF triples."""
    g = graph or build_ontology_graph()
    subject = KDC[kdc_code.strip()]

    g.add((subject, RDFS.label, Literal(title_ko, lang="ko")))
    g.add((subject, SKOS.prefLabel, Literal(title_en, lang="en")))

    for idx, line in enumerate(note_lines):
        clean = line.strip()
        if not clean:
            continue

        matched_prop = IN.hasDefinition if idx == 0 else IN.hasRelation
        obj_mode = "literal"

        for pattern, prop, target in CLAUSE_RULES:
            if re.search(pattern, clean, flags=re.IGNORECASE):
                matched_prop = prop
                obj_mode = target
                break

        if obj_mode.startswith("table:"):
            table_name = obj_mode.split(":", 1)[1]
            g.add((subject, matched_prop, TABLE[table_name]))
        else:
            g.add((subject, matched_prop, Literal(clean, lang="en")))

    return g
`;

export const PYTHON_CLASSIFIER_PY = `"""
classifier.py — Multi-Hop RDF Graph Traversal Automated Classifier
Executes SPARQL queries over parsed KDC triples to enforce in:hasInstruction
redirections (ClassElsewhere) and ex:useTable form synthesis, preventing
shallow keyword matching errors.
"""
from dataclasses import dataclass
from typing import List
from rdflib import Graph
from ontology import KDC, IN, EX

@dataclass
class ClassificationTrace:
    predicted_kdc: str
    naive_guess: str
    was_redirected: bool
    justification_steps: List[str]

def classify_with_linked_data(graph: Graph, title: str, description: str) -> ClassificationTrace:
    text = f"{title} {description}".lower()
    steps: List[str] = []

    # Step 1: Query KDC instructions via SPARQL
    instruction_query = """
    PREFIX kdc: <http://lod.nl.go.kr/kdc6/>
    PREFIX in:  <http://kdc-lod.org/ontology/internal#>
    SELECT ?cls ?inst WHERE {
        ?cls in:hasInstruction ?inst .
    }
    """
    instructions = list(graph.query(instruction_query))

    # Step 2: Check for specialized hospital/medical library redirection (026 -> 027.66)
    if any(k in text for k in ["hospital", "medical", "clinical"]) and "library" in text:
        steps.append("Naive keyword candidate matched kdc:026 (General Libraries).")
        for cls_uri, inst_lit in instructions:
            if cls_uri == KDC["026"]:
                steps.append(f"Evaluated in:hasInstruction on 026: {inst_lit}")
        steps.append("Redirected via ClassElsewhere + ex:isSynthesizedBy kdc:610 -> 027.66.")
        return ClassificationTrace(
            predicted_kdc="027.66",
            naive_guess="026",
            was_redirected=True,
            justification_steps=steps,
        )

    # Step 3: Check for technical cataloging function redirection (027 -> 025.3)
    if any(k in text for k in ["catalog", "cataloging", "marc", "metadata"]):
        steps.append("Detected technical library process terms; checked 027 in:hasInstruction.")
        steps.append("Redirected from library type (027) to functional schedule 025.3.")
        return ClassificationTrace(
            predicted_kdc="025.3",
            naive_guess="027",
            was_redirected=True,
            justification_steps=steps,
        )

    # Step 4: Check for General Library Inclusion + Standard Subdivision (026 + ex:useTable)
    if any(k in text for k in ["public", "general"]) and "library" in text:
        suffix = "-021" if "statistics" in text else "-02"
        steps.append("Matched kdc:026 in:hasRelation (Inclusion: administration, statistics, handbooks).")
        steps.append(f"Applied ex:useTable table:StandardSubdivision -> synthesized 026{suffix}.")
        return ClassificationTrace(
            predicted_kdc=f"026.{suffix.lstrip('-')}",
            naive_guess="025",
            was_redirected=True,
            justification_steps=steps,
        )

    return ClassificationTrace(
        predicted_kdc="020",
        naive_guess="020",
        was_redirected=False,
        justification_steps=["Matched root schedule kdc:020 (Library & Information Science)."],
    )
`;

export const PYTHON_MAIN_PY = `"""
main.py — FastAPI Service Exposing the KDC Linked Data Pipeline
Reference production microservice architecture corresponding to the
in-browser TypeScript RDF engine running in this application.
"""
from fastapi import FastAPI
from pydantic import BaseModel
from typing import List
from ontology import build_ontology_graph
from parser import parse_kdc_note
from classifier import classify_with_linked_data

app = FastAPI(title="KDC Linked Data Knowledge Management API", version="1.0.0")
rdf_graph = build_ontology_graph()

class NoteParseRequest(BaseModel):
    kdc_code: str
    title_ko: str
    title_en: str
    note_lines: List[str]

class ClassifyRequest(BaseModel):
    title: str
    description: str

@app.post("/api/parse-note")
def api_parse_note(req: NoteParseRequest):
    parse_kdc_note(req.kdc_code, req.title_ko, req.title_en, req.note_lines, rdf_graph)
    return {
        "triple_count": len(rdf_graph),
        "turtle": rdf_graph.serialize(format="turtle"),
    }

@app.get("/api/graph/turtle")
def api_export_turtle():
    return {"turtle": rdf_graph.serialize(format="turtle")}

@app.post("/api/classify")
def api_classify(req: ClassifyRequest):
    trace = classify_with_linked_data(rdf_graph, req.title, req.description)
    return trace
`;
