// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { decodeExrRgba, parseExrHeader } from '@/lib/exr-decoder'
import { inspectAdvancedFormat } from '@/lib/format-inspect'

const FIXTURES = {
  none: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAAGRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFsBAAAAAAAAgwEAAAAAAAAAAAAAIAAAAAA8ADwAPAA8AAAAAAA8ADwAAAA8AAAAPAA8AAAAAAA8AQAAACAAAAAAPAA8ADwAPAAAADoAOM00AAAANAA6ZjIAAAA4ADRmLg==',
  rle: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAAWRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFsBAAAAAAAAeAEAAAAAAAAAAAAAFQAAAP8AD4D/vAOA9ESAvIBEvES8gESAvAEAAAAeAAAA/wAGgPZNs4CA5hqAgOZWA4D0RLp+fEy0hnhOuHx6',
  zips: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAAmRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFsBAAAAAAAAegEAAAAAAAAAAAAAFwAAAHicY2hABXuA2AVIuuxx2QNiAAD6eA+9AQAAACAAAAAAPAA8ADwAPAAAADoAOM00AAAANAA6ZjIAAAA4ADRmLg==',
  zip: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAA2RhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFMBAAAAAAAAAAAAAC0AAAB4nGNowAp8Nzc0PJMC4jAgx6VhT4PLHpc9YAaIv6uuxmdLW4XfjpoqAPYuH68=',
  piz: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAABGRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAAQAAAAAA8ADwAPAA8AAAAAAA8ADwAAAA8AAAAPAA8AAAAAAA8ADwAPAA8ADwAAAA6ADjNNAAAADQAOmYyAAAAOAA0Zi4=',
  pxr24:
    'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAABWRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAALgAAAHhes2GAARsodQTMsDkCEYCKMjBY/fsDJM8ymLD9ANJpDBZ/fjEwMKQBAOmxClo=',
} as const

const MULTI_LEVEL_FIXTURES = {
  zip: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAA2RhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAADwAAAAcAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAA8AAAAHAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXIAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAAxQAAAHhelc4xCsJAEIVhS209RvYAXiCoiIK9YGtlIUQJojKzyQVyBcFC8Bg2HmBzDM8gpJt/IYsz1YP3MTOQxLzlvm2aZjUaditBXGiDy5zLXGgD62PkLzx4cOgnveXRAxvkR/R/L0/ftzz6f4L8gXeW//9/P4+H9y0PO9RzZHnV3quqSreaP+tK1YuqqIpohXqBvIbfWy70JfIS/mB55M/IC/jCcvXoX5Dn8EfLhf6KPIM/WR75G/IUvrRcFX1OTm+5/ABvT+3L',
  piz: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAABGRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAADwAAAAcAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAA8AAAAHAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXIAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAAAAQAAAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEQsRDBmMkQ0VTVmNnc3RDjNOFU53jlmOu86dzsAPAAAVSlVLQAwVTGrMgA0qzRVNQA2qzZVNwA4VTirOAA5ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADySMJIwkjCSMJIwkjCSMJIwkjCSMJIwkjCSMJIwkjCSMAAARCxEMGYyRDRVNWY2dzdEOM04VTneOWY67zp3OwA8VSlVLQAwVTGrMgA0qzRVNQA2qzZVNwA4VTirOAA5VTkAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPJI0kjSSNJI0kjSSNJI0kjSSNJI0kjSSNJI0kjSSNJI0AABELEQwZjJENFU1ZjZ3N0Q4zThVOd45ZjrvOnc7ADxVLQAwVTGrMgA0qzRVNQA2qzZVNwA4VTirOAA5VTmrOQA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA82zbbNts22zbbNts22zbbNts22zbbNts22zbbNts22zYAAEQsRDBmMkQ0VTVmNnc3RDjNOFU53jlmOu86dzsAPAAwVTGrMgA0qzRVNQA2qzZVNwA4VTirOAA5VTmrOQA6ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADySOJI4kjiSOJI4kjiSOJI4kjiSOJI4kjiSOJI4kjiSOAAARCxEMGYyRDRVNWY2dzdEOM04VTneOWY67zp3OwA8VTGrMgA0qzRVNQA2qzZVNwA4VTirOAA5VTmrOQA6VToAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPLc5tzm3Obc5tzm3Obc5tzm3Obc5tzm3Obc5tzm3Obc5AABELEQwZjJENFU1ZjZ3N0Q4zThVOd45ZjrvOnc7ADyrMgA0qzRVNQA2qzZVNwA4VTirOAA5VTmrOQA6VTqrOgA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA82zrbOts62zrbOts62zrbOts62zrbOts62zrbOts62zoAAEQsRDBmMkQ0VTVmNnc3RDjNOFU53jlmOu86dzsAPAA0qzRVNQA2qzZVNwA4VTirOAA5VTmrOQA6VTqrOgA7ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAAARCxEMGYyRDRVNWY2dzdEOM04VTneOWY67zp3OwA8qzRVNQA2qzZVNwA4VTirOAA5VTmrOQA6VTqrOgA7VTs=',
} as const

const B44_FIXTURES = {
  b44: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAABmRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAADwAAAAcAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAA8AAAAHAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXIAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAAwAEAALwAAgggggggggggggggvAACCCCCCCCCCCCCCCC8AAIIIIIIIIIIIIIIILwAAgggggggggggggggvAACCCCCCCCCCCCCCCC8AAIIIIIIIIIIIIIIILwAAgggggggggggggggvAACCCCCCCCCCCCCCCCwzQ+ueuueueeubeubbbP+C665665665655656tZgLrrnrrnrrnrnnrnq3NQuereerbOrbLbbLbbP+C665665665655656tZgLrrnrrnrrnrnnrnq3NQuereerbOrbLbbLbbhmB665665565565566rT0bGuaCCCCCCCCCCCCtPRsa5oIIIIIIIIIIIK09GxrmggggggggggggrT0bGuaCCCCCCCCCCCC3NxMrLIIIIIIIIIIIILc3EyssggggggggggggtzcTKyyCCCCCCCCCCCC3NxMrLIIIIIIIIIIIIKpKGgggyyyyqqqqnnnntG4OCCD3333333333324BwoIIPfffffffffffbnXCggg999999999999qkoaCCDLLLKqqqqeeee0bg4IIPfffffffffffbgHCggg999999999999udcKCCD333333333330=',
  b44a: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAB2RhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAADwAAAAcAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAA8AAAAHAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXIAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAAaAEAALwA/LwA/LwA/LwA/LwA/LwA/LwA/LwA/LDND6566565565t65tts/4Lrrnrrnrrnrnnrnq1mAuuueuueuueueeuerc1C56t56ts6tsttstts/4Lrrnrrnrrnrnnrnq1mAuuueuueuueueeuerc1C56t56ts6tsttsttuGYHrrnrrnnrnnrnnrqtPRsa5oIIIIIIIIIIIK09GxrmggggggggggggrT0bGuaCCCCCCCCCCCCtPRsa5oIIIIIIIIIIILc3EyssggggggggggggtzcTKyyCCCCCCCCCCCC3NxMrLIIIIIIIIIIIILc3EyssggggggggggggqkoaCCDLLLKqqqqeeee0bg4IIPfffffffffffbgHCggg999999999999udcKCCD333333333332qShoIIMsssqqqqp5557RuDggg999999999999uAcKCCD33333333333251woIIPfffffffffffQ==',
} as const

const DWA_FIXTURES = {
  dwaa: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAACGRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAADwAAAAcAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAA8AAAAHAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXIAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAA/gIAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG4CAAAAAAAAFwAAAAAAAAAPAAAAAAAAAAQAAAAAAAAAAAEAAAAAAABxAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAASAFIAFAFHACQBQgA0AUEACAEAAAAADv8AAAsCAAB4AgAAAAAAAB////////////////////////////////////64f/////////////////1hv///////+of////////qE///3Qf/////28f/5F/+Rv/kb////////qH/eR/9kf9JH///wQb8ZG/////////////////0of+7H//////wH/Ah///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8wE////////6h////////+oT///9B////0H////Qf///9Bf3kf///dBP///0F/+R//kf95H/+R///8kH/CR/1kb+ZG/////+fH/mR/ykf8BH////////Kh/wEfwf8FG////////eh/ykf////////JH////////rR/wAf////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////6sQAUUUUccAfwUc+jbHFi8TrMu6bUKal7zAkOSB7uhXaA1SgS6qehGMKGjMV1ZFCc1ro96S/PImxpCETjMsHzahXvNihBHH5gZyZ11BegFsAeKxXVlj5rXW/eF4BDADz/9cqf7igJUeB5AoEAyVHBLt42gEEAPv/fwB/PAM6ATs=',
  dwab: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAACWRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAADwAAAAcAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAA8AAAAHAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXIAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAA/gIAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG4CAAAAAAAAFwAAAAAAAAAPAAAAAAAAAAQAAAAAAAAAAAEAAAAAAABxAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAASAFIAFAFHACQBQgA0AUEACAEAAAAADv8AAAsCAAB4AgAAAAAAAB////////////////////////////////////64f/////////////////1hv///////+of////////qE///3Qf/////28f/5F/+Rv/kb////////qH/eR/9kf9JH///wQb8ZG/////////////////0of+7H//////wH/Ah///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8wE////////6h////////+oT///9B////0H////Qf///9Bf3kf///dBP///0F/+R//kf95H/+R///8kH/CR/1kb+ZG/////+fH/mR/ykf8BH////////Kh/wEfwf8FG////////eh/ykf////////JH////////rR/wAf////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////6sQAUUUUccAfwUc+jbHFi8TrMu6bUKal7zAkOSB7uhXaA1SgS6qehGMKGjMV1ZFCc1ro96S/PImxpCETjMsHzahXvNihBHH5gZyZ11BegFsAeKxXVlj5rXW/eF4BDADz/9cqf7igJUeB5AoEAyVHBLt42gEEAPv/fwB/PAM6ATs=',
} as const

const ZSTD_FIXTURES = {
  zstd: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAADWRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAADwAAAAcAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAA8AAAAHAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXIAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAqAEAAAAAAAAKAgAAAAAAAGsCAAAAAAAAzQIAAAAAAAAvAwAAAAAAAJADAAAAAAAA8gMAAAAAAABXBAAAAAAAAAAAAABaAAAAenN0ZC1leHICAAAAAQAAAEIAAAAAAAAAKLUv/SCIzQEARAKAAM3NzM3NZmdmZ2YzHwBmbmbQY+jo6eF0PAAwAC0AKgQCAQEIIFBD9WPoMiZjiYkhJAcKSJlYAQAAAFkAAAB6c3RkLWV4cgIAAAABAAAAQQAAAAAAAAAotS/9IIjFAQAkAoAAmszNzWZnZmdmMzOIAGZuZtBj6Ojp4XQ8ADEAKgQCAQEIICADswMYOpBQxiUWQ1gSEI4ysQIAAABaAAAAenN0ZC1leHICAAAAAQAAAEIAAAAAAAAAKLUv/SCIzQEARAKAAGbNzWZnZmdmMzM0QABmbmbQY+jo6eF0PAAyADQAKgQCAQEIIFBD9WPoMiZjiYkhJDUKXJlYAwAAAFoAAAB6c3RkLWV4cgIAAAABAAAAQgAAAAAAAAAotS/9IIjNAQBEAoAAM81mZ2ZnZjMzNDO9AGZuZtBj6Ojp4XQ8ADMANQAqBAIBAQggUEP1Y+gyJmOJiSEkCwpGmVgEAAAAWQAAAHpzdGQtZXhyAgAAAAEAAABBAAAAAAAAACi1L/0giMUBADQCgABmZ2ZnZjMzNDMzOQBmbmbQY+jo6eF0PAA0ADcAKgQCAQEIIFBD9WPoMiZjiYkhJA0Kup5YBQAAAFoAAAB6c3RkLWV4cgIAAAABAAAAQgAAAAAAAAAotS/9IIjNAQBEAoAAZmdmZ2YzMzQzMzNbAGZuZtBj6Ojp4XQ8ADQAOAAqBAIBAQggUEP1Y+gyJmOJiSEkOQpamVgGAAAAXQAAAHpzdGQtZXhyAgAAAAEAAABFAAAAAAAAACi1L/0giOUBAJQCgADNZmdmZmdmZ2YzMzQzMzMzGQBmbmbQY+jo6eF0PAA0ADkAKgQCAQEHIMDjAWNoGcuYxBgiB6W2AQcAAABdAAAAenN0ZC1leHICAAAAAQAAAEUAAAAAAAAAKLUv/SCI5QEAlAKAADNnZmZnZmdmMzM0MzMzMzTXAGZuZtBj6Ojp4XQ8ADUAOQAqBAIBAQcgwOMBY2gZy5jEGCIHpbYB',
} as const

function bytesOf(base64: string): Uint8Array {
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

function pixelAt(
  pixels: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
): [number, number, number, number] {
  const at = (y * width + x) * 4
  return [pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0, pixels[at + 3] ?? 0]
}

describe('OpenEXR 扫描线像素解码', () => {
  it('无压缩、RLE、ZIPS、ZIP、PIZ、PXR24 六种模式还原出正确的 RGBA 像素', async () => {
    const baseline = await inspectAdvancedFormat('exr', bytesOf(FIXTURES.none))
    expect(baseline.image).toMatchObject({ width: 4, height: 2 })
    const expected = Array.from(baseline.image?.pixels ?? [])
    expect(expected).toHaveLength(32)
    for (const mode of ['rle', 'zips', 'zip', 'piz'] as const) {
      const result = await inspectAdvancedFormat('exr', bytesOf(FIXTURES[mode]))
      expect(result.fields.find((field) => field.label === '像素预览')?.value).toContain('已解码')
      expect(Array.from(result.image?.pixels ?? []), mode).toEqual(expected)
    }
    const lossy = await inspectAdvancedFormat('exr', bytesOf(FIXTURES.pxr24))
    expect(lossy.fields.find((field) => field.label === '像素预览')?.value).toContain('已解码')
    expect(lossy.image?.pixels).toHaveLength(32)
    lossy.image?.pixels.forEach((value, index) => {
      expect(Math.abs(value - expected[index]!)).toBeLessThanOrEqual(1)
    })
    const pixels = baseline.image?.pixels ?? new Uint8ClampedArray()
    const rgb = pixelAt(pixels, 4, 0, 0)
    expect(rgb[0]).toBeGreaterThan(180)
    expect(rgb[1]).toBeLessThan(10)
    expect(rgb[2]).toBeLessThan(10)
    expect(rgb[3]).toBe(255)
    const green = pixelAt(pixels, 4, 1, 0)
    expect(green[1]).toBeGreaterThan(green[0] + 100)
    const blue = pixelAt(pixels, 4, 2, 0)
    expect(blue[2]).toBeGreaterThan(blue[0] + 100)
    const mixed = pixelAt(pixels, 4, 1, 1)
    expect(mixed[2]).toBeGreaterThan(mixed[1])
  })

  it('多级小波（16x8）PIZ 与 ZIP 解码像素逐点一致，不会退化成规则点阵', async () => {
    const zip = await inspectAdvancedFormat('exr', bytesOf(MULTI_LEVEL_FIXTURES.zip))
    const piz = await inspectAdvancedFormat('exr', bytesOf(MULTI_LEVEL_FIXTURES.piz))
    expect(zip.image).toMatchObject({ width: 16, height: 8 })
    expect(piz.image).toMatchObject({ width: 16, height: 8 })
    const zipPixels = Array.from(zip.image?.pixels ?? [])
    const pizPixels = Array.from(piz.image?.pixels ?? [])
    expect(zipPixels).toHaveLength(16 * 8 * 4)
    expect(new Set(zipPixels).size).toBeGreaterThan(16)
    expect(pizPixels).toEqual(zipPixels)
    expect(piz.fields.find((field) => field.label === '像素预览')?.value).toContain('已解码')
  })

  it('B44 与 B44A 两种压缩方式还原出正确的 RGBA 像素', async () => {
    const b44 = await inspectAdvancedFormat('exr', bytesOf(B44_FIXTURES.b44))
    const b44a = await inspectAdvancedFormat('exr', bytesOf(B44_FIXTURES.b44a))
    expect(b44.image).toMatchObject({ width: 16, height: 8 })
    expect(b44a.image).toMatchObject({ width: 16, height: 8 })
    expect(b44.fields.find((field) => field.label === '像素预览')?.value).toContain('已解码')
    expect(b44a.fields.find((field) => field.label === '压缩方式')?.value).toBe('B44A')
    const pixels = b44.image?.pixels ?? new Uint8ClampedArray()
    const pixelsA = b44a.image?.pixels ?? new Uint8ClampedArray()
    expect(Array.from(pixels)).toEqual(Array.from(pixelsA))
    expect(Array.from(pixelAt(pixels, 16, 0, 0))).toEqual([61, 78, 101, 255])
    expect(Array.from(pixelAt(pixels, 16, 1, 0))).toEqual([87, 78, 108, 255])
    expect(new Set(Array.from(pixels)).size).toBeGreaterThan(32)
  })

  it('DWAA 与 DWAB 两种有损压缩方式还原出正确的 RGBA 像素', async () => {
    const dwaa = await inspectAdvancedFormat('exr', bytesOf(DWA_FIXTURES.dwaa))
    const dwab = await inspectAdvancedFormat('exr', bytesOf(DWA_FIXTURES.dwab))
    expect(dwaa.image).toMatchObject({ width: 16, height: 8 })
    expect(dwab.image).toMatchObject({ width: 16, height: 8 })
    expect(dwaa.fields.find((field) => field.label === '像素预览')?.value).toContain('DWAA')
    expect(dwab.fields.find((field) => field.label === '像素预览')?.value).toContain('DWAB')
    expect(dwaa.fields.find((field) => field.label === '压缩方式')?.value).toBe('DWAA')
    expect(dwab.fields.find((field) => field.label === '压缩方式')?.value).toBe('DWAB')
    const pixels = dwaa.image?.pixels ?? new Uint8ClampedArray()
    const pixelsB = dwab.image?.pixels ?? new Uint8ClampedArray()
    expect(Array.from(pixels)).toEqual(Array.from(pixelsB))
    expect(Array.from(pixelAt(pixels, 16, 0, 0))).toEqual([61, 78, 102, 255])
    expect(Array.from(pixelAt(pixels, 16, 1, 0))).toEqual([87, 78, 108, 255])
    expect(new Set(Array.from(pixels)).size).toBeGreaterThan(32)
  })

  it('ZSTD 压缩方式还原出正确的 RGBA 像素', async () => {
    const result = await inspectAdvancedFormat('exr', bytesOf(ZSTD_FIXTURES.zstd))
    expect(result.image).toMatchObject({ width: 16, height: 8 })
    expect(result.fields.find((field) => field.label === '压缩方式')?.value).toBe('ZSTD')
    expect(result.fields.find((field) => field.label === '像素预览')?.value).toContain(
      'ZSTD (1 行)',
    )
    const pixels = result.image?.pixels ?? new Uint8ClampedArray()
    expect(pixels).toHaveLength(16 * 8 * 4)
    expect(Array.from(pixelAt(pixels, 16, 0, 0))).toEqual([62, 77, 101, 255])
    expect(Array.from(pixelAt(pixels, 16, 1, 0))).toEqual([87, 77, 108, 255])
    expect(Array.from(pixelAt(pixels, 16, 15, 7))).toEqual([183, 174, 172, 255])
    expect(new Set(Array.from(pixels)).size).toBeGreaterThan(32)
  })

  it('HTJ2K 等未内置压缩方式保留元数据并返回无像素图', async () => {
    const bytes = bytesOf(FIXTURES.zip)
    const marker = new Uint8Array([
      0x63, 0x6f, 0x6d, 0x70, 0x72, 0x65, 0x73, 0x73, 0x69, 0x6f, 0x6e,
    ])
    let attrAt = -1
    for (let i = 0; i <= bytes.length - marker.length; i++) {
      let hit = true
      for (let k = 0; k < marker.length; k++) if (bytes[i + k] !== marker[k]) hit = false
      if (hit) {
        attrAt = i
        break
      }
    }
    expect(attrAt).toBeGreaterThan(0)
    // compression 属性紧跟在 channels 之后：跳过两段 cstring + 4 字节 size 后即压缩方式字节
    const nameEnd = bytes.indexOf(0, attrAt)
    const typeEnd = bytes.indexOf(0, nameEnd + 1)
    const valueStart = typeEnd + 1 + 4
    expect(bytes[valueStart]).toBe(3)
    bytes[valueStart] = 10
    const header = parseExrHeader(bytes)
    expect(header.compression).toBe(10)
    expect(await decodeExrRgba(bytes, header)).toBeNull()
    const result = await inspectAdvancedFormat('exr', bytes)
    expect(result.image).toBeUndefined()
    expect(result.fields.find((field) => field.label === '压缩方式')?.value).toBe('HTJ2K (256 行)')
    expect(result.fields.find((field) => field.label === '像素预览')?.value).toContain('暂未内置')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
