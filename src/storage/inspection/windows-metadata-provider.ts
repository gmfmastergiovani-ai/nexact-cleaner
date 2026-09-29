import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { SignatureStatus } from '../../shared/contracts.js';

const execFileAsync = promisify(execFile);

export interface PlatformFileMetadata {
  attributes: string[] | 'unknown';
  productName: string | 'unknown';
  companyName: string | 'unknown';
  description: string | 'unknown';
  fileVersion: string | 'unknown';
  productVersion: string | 'unknown';
  copyright: string | 'unknown';
  signatureStatus: SignatureStatus;
  signer: string | 'unknown';
  metadataMs: number;
  signatureMs: number;
}

export interface ExecutableMetadataProvider {
  inspect(filePath: string, verifySignature: boolean): Promise<PlatformFileMetadata>;
}

const unknownMetadata = (signatureStatus: SignatureStatus = 'UNKNOWN'): PlatformFileMetadata => ({
  attributes: 'unknown', productName: 'unknown', companyName: 'unknown', description: 'unknown',
  fileVersion: 'unknown', productVersion: 'unknown', copyright: 'unknown', signatureStatus,
  signer: 'unknown', metadataMs: 0, signatureMs: 0,
});

const asKnown = (value: unknown): string | 'unknown' => typeof value === 'string' && value.trim() ? value.trim() : 'unknown';

function mapSignature(value: unknown): SignatureStatus {
  if (value === 'Valid') return 'VALID_SIGNED';
  if (value === 'NotSigned') return 'UNSIGNED';
  if (value === 'Unknown' || value === 'NotApplicable') return value === 'NotApplicable' ? 'NOT_APPLICABLE' : 'UNKNOWN';
  if (typeof value === 'string' && value.length > 0) return 'SIGNED_INVALID_OR_UNTRUSTED';
  return 'UNKNOWN';
}

export class WindowsMetadataProvider implements ExecutableMetadataProvider {
  async inspect(filePath: string, verifySignature: boolean): Promise<PlatformFileMetadata> {
    if (process.platform !== 'win32') return unknownMetadata(verifySignature ? 'UNKNOWN' : 'NOT_APPLICABLE');
    const script = [
      "$ErrorActionPreference='Stop'",
      '$p=$env:NCL_INSPECT_PATH',
      '$sw=[Diagnostics.Stopwatch]::StartNew()',
      '$i=Get-Item -LiteralPath $p -Force',
      '$v=$i.VersionInfo',
      '$sw.Stop();$metadataMs=$sw.ElapsedMilliseconds',
      "$signatureStatus='NotApplicable';$signer=$null;$signatureMs=0",
      "if($env:NCL_INSPECT_SIGNATURE -eq '1'){$sw.Restart();try{$s=Get-AuthenticodeSignature -LiteralPath $p;$signatureStatus=[string]$s.Status;if($s.SignerCertificate){$signer=$s.SignerCertificate.Subject}}catch{try{$c=[System.Security.Cryptography.X509Certificates.X509Certificate]::CreateFromSignedFile($p);$signer=$c.Subject;$signatureStatus='Unknown'}catch{$signatureStatus='NotSigned'}};$sw.Stop();$signatureMs=$sw.ElapsedMilliseconds}",
      '[pscustomobject]@{Attributes=@($i.Attributes.ToString().Split(",")|%{$_.Trim()});ProductName=$v.ProductName;CompanyName=$v.CompanyName;Description=$v.FileDescription;FileVersion=$v.FileVersion;ProductVersion=$v.ProductVersion;Copyright=$v.LegalCopyright;SignatureStatus=$signatureStatus;Signer=$signer;MetadataMs=$metadataMs;SignatureMs=$signatureMs}|ConvertTo-Json -Compress',
    ].join(';');
    try {
      const { stdout } = await execFileAsync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], {
        windowsHide: true, timeout: 15_000, maxBuffer: 1024 * 1024,
        env: { ...process.env, NCL_INSPECT_PATH: filePath, NCL_INSPECT_SIGNATURE: verifySignature ? '1' : '0' },
      });
      const value = JSON.parse(stdout) as Record<string, unknown>;
      return {
        attributes: Array.isArray(value.Attributes) ? value.Attributes.filter((item): item is string => typeof item === 'string') : 'unknown',
        productName: asKnown(value.ProductName), companyName: asKnown(value.CompanyName), description: asKnown(value.Description),
        fileVersion: asKnown(value.FileVersion), productVersion: asKnown(value.ProductVersion), copyright: asKnown(value.Copyright),
        signatureStatus: verifySignature ? mapSignature(value.SignatureStatus) : 'NOT_APPLICABLE', signer: asKnown(value.Signer),
        metadataMs: Number(value.MetadataMs) || 0, signatureMs: Number(value.SignatureMs) || 0,
      };
    } catch {
      return unknownMetadata(verifySignature ? 'UNKNOWN' : 'NOT_APPLICABLE');
    }
  }
}
