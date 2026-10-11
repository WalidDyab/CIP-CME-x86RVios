param([string]$Dir)
# Opens each generated .xlsx in Microsoft Excel (read-only), records what Excel reports and exports the Main sheet as a PDF
# for visual inspection. Writes <Dir>\office-validation-excel.json. Prints "Office not available" and exits 3 without Excel.
$ErrorActionPreference = 'Stop'
$Dir = (Resolve-Path $Dir).Path
$out = New-Object System.Collections.ArrayList
$pdfDir = Join-Path $Dir 'office-pdf'
New-Item -ItemType Directory -Force $pdfDir | Out-Null
try { $xl = New-Object -ComObject Excel.Application } catch { Write-Output 'Office not available'; exit 3 }
$xl.Visible = $false; $xl.DisplayAlerts = $false
try {
  foreach ($f in Get-ChildItem $Dir -Filter *.xlsx) {
    $rec = [ordered]@{ file = $f.Name; app = 'Excel'; opened = $false }
    try {
      $wb = $xl.Workbooks.Open($f.FullName, 0, $true)
      $rec.opened = $true
      $rec.sheets = @($wb.Worksheets | ForEach-Object { $_.Name + $(if ($_.Visible -ne -1) { ' (hidden)' } else { '' }) })
      $m = $wb.Worksheets.Item('Main')
      $rec.main = [ordered]@{}
      foreach ($a in 'C1', 'C2', 'H1', 'H2', 'A5', 'B5', 'F5', 'J5', 'A10', 'C10', 'F10') { $rec.main[$a] = [string]$m.Range($a).Text }
      $rec.row6 = @(foreach ($c in 'A6', 'B6', 'C6', 'D6', 'E6', 'F6', 'G6', 'H6', 'I6', 'J6') { [string]$m.Range($c).Formula })
      $rec.row6_hidden = [bool]$m.Rows.Item(6).Hidden
      $rec.calc_errors = @()
      $m.PageSetup.Orientation = 2
      $m.PageSetup.Zoom = $false
      $m.PageSetup.FitToPagesWide = 1
      $m.PageSetup.FitToPagesTall = 1
      $m.ExportAsFixedFormat(0, [string](Join-Path $pdfDir ($f.BaseName + ' - Main.pdf')))
      $wb.Close($false)
    } catch { $rec.error = $_.Exception.Message }
    [void]$out.Add($rec)
  }
} finally {
  $xl.Quit()
}
$out | ConvertTo-Json -Depth 6 | Out-File -Encoding utf8 (Join-Path $Dir 'office-validation-excel.json')
Write-Output ('Office validation finished: ' + $out.Count + ' file(s)')
