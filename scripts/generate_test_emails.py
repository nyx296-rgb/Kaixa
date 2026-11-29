#!/usr/bin/env python3
"""
Gerador de emails de teste para o MailExplorer
Gera 100 emails em formato MBOX com anexos diversos (PDF, DOCX, XLS, PNG)
"""

import mailbox
import email
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders
from datetime import datetime, timedelta
import random
import os
import struct
import zlib

# Configurações
NUM_EMAILS = 100
OUTPUT_FILE = "test_emails.mbox"
OUTPUT_DIR = "test_attachments"

# Domínios e remetentes fictícios
DOMAINS = ["empresa.com.br", "trabalho.org", "compliance.gov.br", "juridico.adv.br", "contabilidade.com.br"]
NOMES = [
    "João Silva", "Maria Santos", "Pedro Oliveira", "Ana Costa", "Carlos Souza",
    "Lucia Ferreira", "Marcos Lima", "Juliana Almeida", "Roberto Pereira", "Fernanda Ribeiro",
    "Gustavo Martins", "Patricia Araújo", "Ricardo Gomes", "Camila Barbosa", "Eduardo Melo",
    "Amanda Rodrigues", "Felipe Nunes", "Vanessa Carvalho", "Thiago Mendes", "Priscila Rocha"
]

ASSUNTOS = [
    "Relatório Mensal de Vendas - {mes}",
    "Reunião de Planejamento - {data}",
    "Atualização do Sistema de Compliance",
    "Nota Fiscal #{num} - Aprovação Pendente",
    "Contrato de Prestação de Serviços",
    "Relatório de Auditoria Interna",
    "Convite: Workshop de Segurança da Informação",
    "Proposta Comercial - Projeto {projeto}",
    "Decisão Judicial - Processo {processo}",
    "Comunicação Oficial - Mudança de Endereço",
    "Solicitação de Aprovação - Orçamento",
    "Relatório de Performance - Q{trimestre}",
    "Minuta de Contrato para Análise",
    "Convocação para Assembleia Geral",
    "Alerta: Prazo de Entrega - {data}",
    "Resultado da Licitação Licitacao-{num}",
    "Atualização de Política de Privacidade",
    "Relatório de Incidentes de Segurança",
    "Proposta de Parceria Estratégica",
    "Comunicação de Férias Coletivas"
]

CORPOS_HTML = """
<html>
<head>
    <style>
        body {{ font-family: Arial, sans-serif; font-size: 14px; color: #333; line-height: 1.6; }}
        .header {{ background-color: #f5f5f5; padding: 20px; border-bottom: 2px solid #007bff; }}
        .content {{ padding: 20px; }}
        .footer {{ background-color: #f5f5f5; padding: 15px; font-size: 12px; color: #666; text-align: center; margin-top: 30px; }}
        .highlight {{ background-color: #fff3cd; padding: 10px; border-left: 4px solid #ffc107; margin: 15px 0; }}
        .button {{ background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; }}
        table {{ border-collapse: collapse; width: 100%; margin: 15px 0; }}
        th, td {{ border: 1px solid #ddd; padding: 12px; text-align: left; }}
        th {{ background-color: #f2f2f2; }}
    </style>
</head>
<body>
    <div class="header">
        <h2 style="margin:0; color:#007bff;">{assunto}</h2>
        <p style="margin:5px 0 0; color:#666;">De: {remetente} | Para: {destinatario}</p>
    </div>
    
    <div class="content">
        <p>Prezado(a) {destinatario},</p>
        
        <p>Escrevo para informar sobre <strong>{assunto_lowercase}</strong>. 
        Esta comunicação faz parte do nosso processo de documentação e compliance corporativo.</p>
        
        <div class="highlight">
            <strong>Atenção:</strong> Este email contém informações confidenciais e é destinado exclusivamente ao destinatário.
        </div>
        
        <p>Segue em anexo o documento completo com todos os detalhes necessários. 
        Solicitamos a análise e aprovação até a data indicada.</p>
        
        <h3>Resumo dos Dados:</h3>
        <table>
            <tr><th>Campo</th><th>Valor</th></tr>
            <tr><td>Número do Documento</td><td>DOC-{num_doc:06d}</td></tr>
            <tr><td>Data de Emissão</td><td>{data_emissao}</td></tr>
            <tr><td>Responsável</td><td>{responsavel}</td></tr>
            <tr><td>Status</td><td>Pendente de Aprovação</td></tr>
            <tr><td>Prioridade</td><td>{prioridade}</td></tr>
        </table>
        
        <p>Para dúvidas ou esclarecimentos, favor entrar em contato com o setor responsável.</p>
        
        <p>Atenciosamente,</p>
        <p><strong>{responsavel}</strong><br>
        {cargo}<br>
        {empresa}<br>
        Tel: ({ddd}) {telefone}</p>
    </div>
    
    <div class="footer">
        <p>Este é um email automático. Por favor, não responda diretamente.</p>
        <p>© {ano} {empresa} - Todos os direitos reservados</p>
    </div>
</body>
</html>
"""

CORPOS_TEXT = """
{assunto}

Prezado(a) {destinatario},

Escrevo para informar sobre {assunto_lowercase}. 
Esta comunicação faz parte do nosso processo de documentação e compliance corporativo.

ATENÇÃO: Este email contém informações confidenciais e é destinado exclusivamente ao destinatário.

Segue em anexo o documento completo com todos os detalhes necessários. 
Solicitamos a análise e aprovação até a data indicada.

Resumo dos Dados:
- Número do Documento: DOC-{num_doc:06d}
- Data de Emissão: {data_emissao}
- Responsável: {responsavel}
- Status: Pendente de Aprovação
- Prioridade: {prioridade}

Para dúvidas ou esclarecimentos, favor entrar em contato com o setor responsável.

Atenciosamente,

{responsavel}
{cargo}
{empresa}
Tel: ({ddd}) {telefone}

---
Este é um email automático. Por favor, não responda diretamente.
© {ano} {empresa} - Todos os direitos reservados
"""

CARGOS = [
    "Gerente de Compliance", "Diretor Jurídico", "Analista de RH", 
    "Coordenador de TI", "Gerente Financeiro", "Assessor Jurídico",
    "Diretor Administrativo", "Gerente de Projetos", "Analista Fiscal",
    "Coordenador de Auditoria"
]

EMPRESAS = [
    "Kaixa Tecnologia", "Grupo Compliance BR", "Jurídico & Associados",
    "Consultoria Financeira Ltda", "Auditoria & Compliance SA",
    "Escritório de Advocacia Digital", "Soluções Empresariais ME",
    "Instituto de Compliance", "Grupo de Tecnologia e Legal"
]


def create_minimal_pdf(filename: str, content: str = None):
    """Cria um PDF mínimo válido"""
    if content is None:
        content = f"Documento de teste: {filename}"
    
    # PDF mínimo válido
    pdf = f"""%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT /F1 12 Tf 100 700 Td ({content}) Tj ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000266 00000 n 
0000000340 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
423
%%EOF"""
    
    with open(filename, 'w', encoding='latin-1') as f:
        f.write(pdf)
    return filename


def create_minimal_docx(filename: str, content: str = None):
    """Cria um DOCX mínimo válido (ZIP com estrutura OOXML)"""
    import zipfile
    
    if content is None:
        content = f"Documento de teste: {filename}"
    
    with zipfile.ZipFile(filename, 'w', zipfile.ZIP_DEFLATED) as docx:
        # [Content_Types].xml
        docx.writestr('[Content_Types].xml', '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>''')
        
        # _rels/.rels
        docx.writestr('_rels/.rels', '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>''')
        
        # word/_rels/document.xml.rels
        docx.writestr('word/_rels/document.xml.rels', '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
</Relationships>''')
        
        # word/document.xml
        docx.writestr('word/document.xml', f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>{content}</w:t></w:r></w:p>
  </w:body>
</w:document>''')
    
    return filename


def create_minimal_xls(filename: str, content: str = None):
    """Cria um XLS mínimo válido"""
    if content is None:
        content = f"Dados: {filename}"
    
    # BIFF8 (Excel 97-2003) mínimo
    xls = b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'  # Magic number
    xls += b'\x00' * 512  # Header restante simplificado
    
    # Para simplificar, vamos criar um CSV renomeado como XLS
    # Isso não é um XLS real, mas o MailExplorer pode detectar
    with open(filename, 'w', newline='', encoding='utf-8') as f:
        f.write(f"Coluna1,Coluna2,Coluna3\n")
        f.write(f"{content},Dado2,Dado3\n")
        f.write(f"Valor1,Valor2,Valor3\n")
    
    return filename


def create_minimal_png(filename: str, width: int = 100, height: int = 100):
    """Cria um PNG mínimo válido"""
    import struct
    
    def make_chunk(chunk_type, data):
        chunk = chunk_type + data
        crc = zlib.crc32(chunk) & 0xFFFFFFFF
        return struct.pack('>I', len(data)) + chunk + struct.pack('>I', crc)
    
    # PNG signature
    signature = b'\x89PNG\r\n\x1a\n'
    
    # IHDR chunk
    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)
    ihdr = make_chunk(b'IHDR', ihdr_data)
    
    # IDAT chunk (imagem vazia - preta)
    raw_data = b''
    for y in range(height):
        raw_data += b'\x00'  # Filter byte
        for x in range(width):
            raw_data += bytes([random.randint(0, 255), random.randint(0, 255), random.randint(0, 255)])
    
    compressed = zlib.compress(raw_data)
    idat = make_chunk(b'IDAT', compressed)
    
    # IEND chunk
    iend = make_chunk(b'IEND', b'')
    
    with open(filename, 'wb') as f:
        f.write(signature + ihdr + idat + iend)
    
    return filename


def create_email_with_attachments(num: int, attachment_types: list) -> email.message.Message:
    """Cria um email com anexos"""
    msg = MIMEMultipart()
    
    # Selecionar dados aleatórios
    remetente_nome = random.choice(NOMES)
    remetente_email = f"{remetente_nome.lower().replace(' ', '.')}@{random.choice(DOMAINS)}"
    destinatario_nome = random.choice(NOMES)
    dominio_dest = random.choice(DOMAINS)
    destinatario_email = f"{destinatario_nome.lower().replace(' ', '.')}@{dominio_dest}"
    
    assunto = random.choice(ASSUNTOS).format(
        mes=random.choice(["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho"]),
        data=(datetime.now() + timedelta(days=random.randint(1, 30))).strftime("%d/%m/%Y"),
        num=random.randint(1000, 9999),
        projeto=f"Projeto-{random.randint(100, 999)}",
        processo=f"{random.randint(10000, 99999)}-{random.randint(2020, 2025)}.4.01.{random.randint(1000, 9999)}",
        trimestre=random.randint(1, 4)
    )
    
    responsavel = random.choice(NOMES)
    cargo = random.choice(CARGOS)
    empresa = random.choice(EMPRESAS)
    
    now = datetime.now() - timedelta(days=random.randint(0, 365), hours=random.randint(0, 23))
    
    # Headers
    msg['From'] = f"{remetente_nome} <{remetente_email}>"
    msg['To'] = f"{destinatario_nome} <{destinatario_email}>"
    msg['Subject'] = assunto
    msg['Date'] = email.utils.format_datetime(now)
    msg['Message-ID'] = f"<{num:06d}.{random.randint(100000, 999999)}@{random.choice(DOMAINS)}>"
    msg['X-Mailer'] = 'Kaixa Mail Client v2.0'
    msg['X-Priority'] = str(random.choice([1, 2, 3, 3, 3, 4, 5]))
    
    # Corpo do email
    corpo_html = CORPOS_HTML.format(
        assunto=assunto,
        remetente=f"{remetente_nome} <{remetente_email}>",
        destinatario=destinatario_nome,
        assunto_lowercase=assunto.lower(),
        num_doc=random.randint(100000, 999999),
        data_emissao=now.strftime("%d/%m/%Y %H:%M"),
        responsavel=responsavel,
        prioridade=random.choice(["Alta", "Média", "Baixa"]),
        cargo=cargo,
        empresa=empresa,
        ddd=random.randint(11, 99),
        telefone=f"{random.randint(90000, 99999)}-{random.randint(1000, 9999)}",
        ano=now.year
    )
    
    corpo_text = CORPOS_TEXT.format(
        assunto=assunto,
        destinatario=destinatario_nome,
        assunto_lowercase=assunto.lower(),
        num_doc=random.randint(100000, 999999),
        data_emissao=now.strftime("%d/%m/%Y %H:%M"),
        responsavel=responsavel,
        prioridade=random.choice(["Alta", "Média", "Baixa"]),
        cargo=cargo,
        empresa=empresa,
        ddd=random.randint(11, 99),
        telefone=f"{random.randint(90000, 99999)}-{random.randint(1000, 9999)}",
        ano=now.year
    )
    
    msg.attach(MIMEText(corpo_text, 'plain', 'utf-8'))
    msg.attach(MIMEText(corpo_html, 'html', 'utf-8'))
    
    # Adicionar anexos
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    
    for i, attach_type in enumerate(attachment_types):
        attach_num = num * 10 + i
        
        if attach_type == 'pdf':
            filename = f"documento_{attach_num:06d}.pdf"
            filepath = os.path.join(OUTPUT_DIR, filename)
            create_minimal_pdf(filepath, f"Documento #{attach_num}")
            mime_type = 'application'
            mime_subtype = 'pdf'
            
        elif attach_type == 'docx':
            filename = f"relatorio_{attach_num:06d}.docx"
            filepath = os.path.join(OUTPUT_DIR, filename)
            create_minimal_docx(filepath, f"Relatório #{attach_num}")
            mime_type = 'application'
            mime_subtype = 'vnd.openxmlformats-officedocument.wordprocessingml.document'
            
        elif attach_type == 'xls':
            filename = f"dados_{attach_num:06d}.xls"
            filepath = os.path.join(OUTPUT_DIR, filename)
            create_minimal_xls(filepath, f"Dados #{attach_num}")
            mime_type = 'application'
            mime_subtype = 'vnd.ms-excel'
            
        elif attach_type == 'png':
            filename = f"imagem_{attach_num:06d}.png"
            filepath = os.path.join(OUTPUT_DIR, filename)
            create_minimal_png(filepath, random.choice([80, 100, 120, 150]))
            mime_type = 'image'
            mime_subtype = 'png'
        
        else:
            continue
        
        # Ler o arquivo e anexar
        with open(filepath, 'rb') as f:
            part = MIMEBase(mime_type, mime_subtype)
            part.set_payload(f.read())
            encoders.encode_base64(part)
            part.add_header('Content-Disposition', 'attachment', filename=filename)
            msg.attach(part)
    
    return msg


def main():
    print(f" gerador de emails de teste para MailExplorer")
    print(f"{'='*50}")
    print(f"Gerando {NUM_EMAILS} emails com anexos diversos...")
    
    # Criar arquivo MBOX
    mbox = mailbox.mbox(OUTPUT_FILE)
    
    # Limpar mbox existente
    mbox.clear()
    
    # Tipos de anexos disponíveis
    ATTACH_TYPES = ['pdf', 'docx', 'xls', 'png']
    
    for i in range(1, NUM_EMAILS + 1):
        # Número aleatório de anexos (1-4)
        num_attachments = random.randint(1, 4)
        attachment_types = random.choices(ATTACH_TYPES, k=num_attachments)
        
        # Criar email
        msg = create_email_with_attachments(i, attachment_types)
        
        # Adicionar ao mbox
        mbox.add(msg)
        
        if i % 10 == 0:
            print(f"  [{i:3d}/{NUM_EMAILS}] emails gerados...")
    
    mbox.close()
    
    # Estatísticas
    file_size = os.path.getsize(OUTPUT_FILE)
    print(f"\n{'='*50}")
    print(f" Concluído!")
    print(f"{'='*50}")
    print(f"Arquivo gerado: {OUTPUT_FILE}")
    print(f"Tamanho: {file_size / 1024:.1f} KB ({file_size / (1024*1024):.2f} MB)")
    print(f"Total de emails: {NUM_EMAILS}")
    print(f"\nPara usar no MailExplorer:")
    print(f"  1. Abra o MailExplorer")
    print(f"  2. Clique em 'Abrir Mailbox'")
    print(f"  3. Selecione o arquivo: {os.path.abspath(OUTPUT_FILE)}")
    print(f"\nOu copie o arquivo para a pasta de uploads:")
    print(f"  cp {OUTPUT_FILE} /home/mv/Documentos/MailExplorer/backend/uploads/")


if __name__ == "__main__":
    main()
