# 只读核验 tests/lan.py 生成的独立 CSV，关闭时不保存。
$ErrorActionPreference = "Stop"
$file = (Resolve-Path -LiteralPath "$PSScriptRoot/../frontend/test-results/export.csv").Path
$excel = New-Object -ComObject Excel.Application
try {
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.AutomationSecurity = 3
    $book = $excel.Workbooks.Open($file, 0, $true)
    $sheet = $book.Worksheets.Item(1)
    $name = $sheet.Cells.Item(2,2).Value2
    $text = $sheet.Cells.Item(2,6).Value2
    $formula = $sheet.Cells.Item(2,6).HasFormula
    if ($sheet.Cells.Item(1,1).Value2 -ne '班级' -or $name -ne '小林' -or $formula -or $text -notlike '*=1+2') {
        throw "Excel CSV 中文或公式防护验证失败"
    }
    Write-Output "PASS Excel $($excel.Version) $name $text HasFormula=$formula"
} finally {
    if ($book) { $book.Close($false) }
    $excel.Quit()
    foreach ($obj in @($sheet,$book,$excel)) {
        if ($obj) { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($obj) }
    }
}
