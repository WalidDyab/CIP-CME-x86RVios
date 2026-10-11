param([string]$Dir)
# Opens each generated .docx in Microsoft Word (read-only), records what Word reports and exports a PDF for visual inspection.
# Writes <Dir>\office-validation-word.json. Prints "Office not available" and exits 3 when Word cannot be started.
$pdfDir = Join-Path $Dir 'office-pdf'
New-Item -ItemType Directory -Force $pdfDir | Out-Null
try { $wd = New-Object -ComObject Word.Application } catch { Write-Output 'Office not available'; exit 3 }
$wd.Visible = $false
$wd.DisplayAlerts = 0
$out = @()
foreach ($f in Get-ChildItem $Dir -Filter *.docx) {
  $rec = @{ file = $f.Name; app = 'Word'; opened = $false }
  try {
    $doc = $wd.Documents.Open([string]$f.FullName, $false, $true)
    $rec.opened = $true
    $rec.paragraphs = $doc.Paragraphs.Count
    $rec.tables = $doc.Tables.Count
    $rec.pages = $doc.ComputeStatistics(2)
    $rec.compat_mode = [string]$doc.CompatibilityMode
    $pdfPath = [string](Join-Path $pdfDir ($f.BaseName + '.pdf'))
    $doc.SaveAs2([string]$pdfPath, 17)
    $doc.Close($false)
  } catch { $rec.error = $_.Exception.Message }
  $out += $rec
}
$wd.Quit()
ConvertTo-Json -InputObject $out -Depth 5 | Out-File -Encoding utf8 (Join-Path $Dir 'office-validation-word.json')
Write-Output ('Word validation finished: ' + $out.Count + ' file(s)')
